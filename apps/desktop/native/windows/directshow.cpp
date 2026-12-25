#include "directshow.hpp"

#include <dvdmedia.h>

#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cwctype>
#include <memory>
#include <optional>
#include <stdexcept>
#include <utility>

using Microsoft::WRL::ComPtr;

namespace {
constexpr REFERENCE_TIME kTicksPerSecond = 10'000'000;
constexpr int kWidth = 1920;
constexpr int kHeight = 1080;
constexpr HRESULT kEndOfStream = HRESULT_FROM_WIN32(ERROR_HANDLE_EOF);

bool NearInterval(REFERENCE_TIME value, REFERENCE_TIME expected, REFERENCE_TIME tolerance) {
    return expected - tolerance <= value && value <= expected + tolerance;
}

void Require(HRESULT result, const char* operation) {
    if (FAILED(result)) {
        char message[160];
        std::snprintf(message, sizeof(message), "%s failed (0x%08lX).", operation,
                      static_cast<unsigned long>(result));
        throw std::runtime_error(message);
    }
}

void FreeMediaType(AM_MEDIA_TYPE& type) {
    CoTaskMemFree(type.pbFormat);
    if (type.pUnk) type.pUnk->Release();
    type = {};
}

struct MediaTypeDeleter {
    void operator()(AM_MEDIA_TYPE* type) const {
        if (type) {
            FreeMediaType(*type);
            CoTaskMemFree(type);
        }
    }
};
using MediaType = std::unique_ptr<AM_MEDIA_TYPE, MediaTypeDeleter>;

HRESULT CopyMediaType(AM_MEDIA_TYPE& target, const AM_MEDIA_TYPE& source) {
    auto* bytes = static_cast<BYTE*>(CoTaskMemAlloc(source.cbFormat));
    if (!bytes && source.cbFormat) return E_OUTOFMEMORY;
    if (source.cbFormat) std::memcpy(bytes, source.pbFormat, source.cbFormat);
    target = source;
    target.pbFormat = bytes;
    if (target.pUnk) target.pUnk->AddRef();
    return S_OK;
}

struct VideoHeader {
    BITMAPINFOHEADER* bitmap;
    RECT crop;
    REFERENCE_TIME* interval;
    bool interlaced;
};

std::optional<VideoHeader> GetVideoHeader(const AM_MEDIA_TYPE& type) {
    if (type.majortype != MEDIATYPE_Video || !type.pbFormat) return std::nullopt;
    if (type.formattype == FORMAT_VideoInfo && type.cbFormat >= sizeof(VIDEOINFOHEADER)) {
        auto* header = reinterpret_cast<VIDEOINFOHEADER*>(type.pbFormat);
        return VideoHeader{&header->bmiHeader, header->rcSource, &header->AvgTimePerFrame, false};
    }
    if (type.formattype == FORMAT_VideoInfo2 && type.cbFormat >= sizeof(VIDEOINFOHEADER2)) {
        auto* header = reinterpret_cast<VIDEOINFOHEADER2*>(type.pbFormat);
        return VideoHeader{&header->bmiHeader, header->rcSource, &header->AvgTimePerFrame,
                           (header->dwInterlaceFlags & AMINTERLACE_IsInterlaced) != 0};
    }
    return std::nullopt;
}

std::optional<CaptureFormat> GetYuy2Format(const AM_MEDIA_TYPE& type) {
    const auto header = GetVideoHeader(type);
    if (!header || type.subtype != MEDIASUBTYPE_YUY2 || header->interlaced) return std::nullopt;
    const auto& bitmap = *header->bitmap;
    if (bitmap.biSize < sizeof(BITMAPINFOHEADER) || bitmap.biPlanes != 1 || bitmap.biBitCount != 16 ||
        bitmap.biCompression != MEDIASUBTYPE_YUY2.Data1 || bitmap.biWidth <= 0 ||
        bitmap.biWidth > 16384 || bitmap.biHeight == 0 || bitmap.biHeight < -16384 ||
        bitmap.biHeight > 16384 || bitmap.biWidth % 2 != 0) {
        return std::nullopt;
    }

    // DirectShow YUV DIBs are top-down regardless of the sign of biHeight.
    const LONG rows = std::abs(bitmap.biHeight);
    RECT crop = header->crop;
    if (crop.left == 0 && crop.right == 0 && crop.top == 0 && crop.bottom == 0) {
        crop = {0, 0, bitmap.biWidth, rows};
    }
    if (crop.left < 0 || crop.top < 0 || crop.right > bitmap.biWidth || crop.bottom > rows ||
        crop.left >= crop.right || crop.top >= crop.bottom || (crop.left | crop.right) % 2 != 0) {
        return std::nullopt;
    }
    const auto bytes = static_cast<std::size_t>(bitmap.biWidth) * 2 * rows;
    // biWidth supplies the YUY2 row stride. Reject an inconsistent declared layout.
    if (bitmap.biSizeImage != 0 && bitmap.biSizeImage != bytes) return std::nullopt;

    return CaptureFormat{{crop.right - crop.left, crop.bottom - crop.top, bitmap.biWidth * 2,
                          crop.left, crop.top, bytes, bitmap.biSizeImage != 0},
                         *header->interval};
}

struct Mode {
    MediaType type;
    REFERENCE_TIME minInterval;
    REFERENCE_TIME maxInterval;
};

std::vector<Mode> ReadModes(IAMStreamConfig& config) {
    int count = 0;
    int size = 0;
    Require(config.GetNumberOfCapabilities(&count, &size), "GetNumberOfCapabilities");
    if (count < 0 || size < static_cast<int>(sizeof(VIDEO_STREAM_CONFIG_CAPS))) {
        throw std::runtime_error("Unexpected DirectShow capability layout.");
    }
    std::vector<BYTE> data(size);
    std::vector<Mode> modes;
    for (int index = 0; index < count; ++index) {
        AM_MEDIA_TYPE* raw = nullptr;
        const HRESULT result = config.GetStreamCaps(index, &raw, data.data());
        MediaType type(raw);
        if (result != S_OK || !type) continue;
        VIDEO_STREAM_CONFIG_CAPS caps{};
        std::memcpy(&caps, data.data(), sizeof(caps));
        modes.push_back({std::move(type), caps.MinFrameInterval, caps.MaxFrameInterval});
    }
    return modes;
}

std::wstring ReadProperty(IPropertyBag& bag, const wchar_t* key) {
    VARIANT value;
    VariantInit(&value);
    std::wstring result;
    if (SUCCEEDED(bag.Read(key, &value, nullptr)) && value.vt == VT_BSTR && value.bstrVal) {
        result = value.bstrVal;
    }
    VariantClear(&value);
    return result;
}

struct CapturePin {
    ComPtr<IPin> pin;
    ComPtr<IAMStreamConfig> config;
};

CapturePin FindCapturePin(IGraphBuilder& graph, IBaseFilter& source) {
    ComPtr<ICaptureGraphBuilder2> builder;
    Require(CoCreateInstance(CLSID_CaptureGraphBuilder2, nullptr, CLSCTX_INPROC_SERVER,
                            IID_PPV_ARGS(&builder)), "Create CaptureGraphBuilder");
    Require(builder->SetFiltergraph(&graph), "SetFiltergraph");
    CapturePin capture;
    Require(builder->FindPin(&source, PINDIR_OUTPUT, &PIN_CATEGORY_CAPTURE, &MEDIATYPE_Video, FALSE,
                             0, &capture.pin), "Find video capture pin");
    Require(capture.pin.As(&capture.config), "Query IAMStreamConfig");
    return capture;
}

template<typename Interface, typename Item, typename MakeItem>
class SingleEnumerator final : public Interface {
public:
    SingleEnumerator(MakeItem makeItem, bool done = false) : makeItem_(std::move(makeItem)), done_(done) {}

    STDMETHODIMP QueryInterface(REFIID iid, void** result) override {
        if (!result) return E_POINTER;
        *result = nullptr;
        if (iid != IID_IUnknown && iid != __uuidof(Interface)) return E_NOINTERFACE;
        *result = static_cast<Interface*>(this);
        AddRef();
        return S_OK;
    }

    STDMETHODIMP_(ULONG) AddRef() override { return ++refs_; }
    STDMETHODIMP_(ULONG) Release() override {
        const ULONG count = --refs_;
        if (!count) delete this;
        return count;
    }

    STDMETHODIMP Next(ULONG count, Item** output, ULONG* fetched) override {
        if (fetched) *fetched = 0;
        if (count == 0) return S_OK;
        if (!output || (!fetched && count != 1)) return E_POINTER;
        if (done_) return S_FALSE;
        const HRESULT result = makeItem_(*output);
        if (FAILED(result)) return result;
        done_ = true;
        if (fetched) *fetched = 1;
        return count == 1 ? S_OK : S_FALSE;
    }

    STDMETHODIMP Skip(ULONG count) override {
        if (!count) return S_OK;
        if (done_) return S_FALSE;
        done_ = true;
        return count == 1 ? S_OK : S_FALSE;
    }

    STDMETHODIMP Reset() override { done_ = false; return S_OK; }

    STDMETHODIMP Clone(Interface** clone) override {
        if (!clone) return E_POINTER;
        *clone = new (std::nothrow) SingleEnumerator(makeItem_, done_);
        return *clone ? S_OK : E_OUTOFMEMORY;
    }

private:
    std::atomic<ULONG> refs_{1};
    MakeItem makeItem_;
    bool done_;
};

// A single in-process filter with an input pin. No filter is registered with Windows.
class Yuy2Sink final : public IBaseFilter, public IPin, public IMemInputPin {
public:
    Yuy2Sink(FrameQueue& frames, MediaType type, REFERENCE_TIME interval)
        : frames_(frames), type_(std::move(type)), interval_(interval) {}

    ~Yuy2Sink() { FreeMediaType(connectedType_); }

    STDMETHODIMP QueryInterface(REFIID iid, void** result) override {
        if (!result) return E_POINTER;
        *result = nullptr;
        if (iid == IID_IUnknown || iid == IID_IBaseFilter || iid == IID_IMediaFilter || iid == IID_IPersist) {
            *result = static_cast<IBaseFilter*>(this);
        } else if (iid == IID_IPin) {
            *result = static_cast<IPin*>(this);
        } else if (iid == IID_IMemInputPin) {
            *result = static_cast<IMemInputPin*>(this);
        }
        if (!*result) return E_NOINTERFACE;
        AddRef();
        return S_OK;
    }

    STDMETHODIMP_(ULONG) AddRef() override { return ++refs_; }
    STDMETHODIMP_(ULONG) Release() override {
        const ULONG count = --refs_;
        if (!count) delete this;
        return count;
    }

    STDMETHODIMP GetClassID(CLSID* id) override {
        if (!id) return E_POINTER;
        *id = CLSID_NULL;
        return S_OK;
    }

    STDMETHODIMP Stop() override { state_ = State_Stopped; return S_OK; }
    STDMETHODIMP Pause() override { state_ = State_Paused; return S_OK; }
    STDMETHODIMP Run(REFERENCE_TIME) override { state_ = State_Running; return S_OK; }
    STDMETHODIMP GetState(DWORD, FILTER_STATE* state) override {
        if (!state) return E_POINTER;
        *state = state_.load();
        return S_OK;
    }

    STDMETHODIMP SetSyncSource(IReferenceClock* clock) override { clock_ = clock; return S_OK; }
    STDMETHODIMP GetSyncSource(IReferenceClock** clock) override { return clock_.CopyTo(clock); }

    STDMETHODIMP EnumPins(IEnumPins** pins) override {
        if (!pins) return E_POINTER;
        auto make = [pin = ComPtr<IPin>(this)](IPin*& item) { return pin.CopyTo(&item); };
        *pins = new (std::nothrow) SingleEnumerator<IEnumPins, IPin, decltype(make)>(std::move(make));
        return *pins ? S_OK : E_OUTOFMEMORY;
    }

    STDMETHODIMP FindPin(LPCWSTR id, IPin** pin) override {
        if (!id || !pin) return E_POINTER;
        *pin = nullptr;
        if (std::wcscmp(id, L"Input") != 0) return VFW_E_NOT_FOUND;
        *pin = this;
        AddRef();
        return S_OK;
    }

    STDMETHODIMP QueryFilterInfo(FILTER_INFO* info) override {
        if (!info) return E_POINTER;
        wcscpy_s(info->achName, name_);
        info->pGraph = graph_;
        if (graph_) graph_->AddRef();
        return S_OK;
    }

    STDMETHODIMP JoinFilterGraph(IFilterGraph* graph, LPCWSTR name) override {
        graph_ = graph;
        wcsncpy_s(name_, name ? name : L"YUY2 Sink", _TRUNCATE);
        return S_OK;
    }

    STDMETHODIMP QueryVendorInfo(LPWSTR* vendor) override {
        if (!vendor) return E_POINTER;
        *vendor = nullptr;
        return E_NOTIMPL;
    }

    STDMETHODIMP Connect(IPin*, const AM_MEDIA_TYPE*) override { return VFW_E_INVALID_DIRECTION; }

    STDMETHODIMP ReceiveConnection(IPin* peer, const AM_MEDIA_TYPE* type) override {
        if (!peer || !type) return E_POINTER;
        if (state_ != State_Stopped) return VFW_E_NOT_STOPPED;
        if (peer_) return VFW_E_ALREADY_CONNECTED;
        PIN_DIRECTION direction;
        if (peer->QueryDirection(&direction) != S_OK || direction != PINDIR_OUTPUT) {
            return VFW_E_INVALID_DIRECTION;
        }
        if (QueryAccept(type) != S_OK) return VFW_E_TYPE_NOT_ACCEPTED;
        const auto result = CopyMediaType(connectedType_, *type);
        if (SUCCEEDED(result)) peer_ = peer;
        return result;
    }

    STDMETHODIMP Disconnect() override {
        if (state_ != State_Stopped) return VFW_E_NOT_STOPPED;
        if (!peer_) return S_FALSE;
        peer_.Reset();
        allocator_.Reset();
        FreeMediaType(connectedType_);
        return S_OK;
    }

    STDMETHODIMP ConnectedTo(IPin** peer) override {
        if (!peer) return E_POINTER;
        *peer = nullptr;
        return peer_ ? peer_.CopyTo(peer) : VFW_E_NOT_CONNECTED;
    }

    STDMETHODIMP ConnectionMediaType(AM_MEDIA_TYPE* type) override {
        if (!type) return E_POINTER;
        *type = {};
        return peer_ ? CopyMediaType(*type, connectedType_) : VFW_E_NOT_CONNECTED;
    }

    STDMETHODIMP QueryPinInfo(PIN_INFO* info) override {
        if (!info) return E_POINTER;
        info->pFilter = this;
        AddRef();
        info->dir = PINDIR_INPUT;
        wcscpy_s(info->achName, L"Input");
        return S_OK;
    }

    STDMETHODIMP QueryDirection(PIN_DIRECTION* direction) override {
        if (!direction) return E_POINTER;
        *direction = PINDIR_INPUT;
        return S_OK;
    }

    STDMETHODIMP QueryId(LPWSTR* id) override {
        if (!id) return E_POINTER;
        constexpr wchar_t name[] = L"Input";
        *id = static_cast<wchar_t*>(CoTaskMemAlloc(sizeof(name)));
        if (!*id) return E_OUTOFMEMORY;
        std::memcpy(*id, name, sizeof(name));
        return S_OK;
    }

    STDMETHODIMP QueryAccept(const AM_MEDIA_TYPE* type) override {
        if (!type) return E_POINTER;
        const auto format = GetYuy2Format(*type);
        return format && format->layout.width == kWidth && format->layout.height == kHeight &&
                       NearInterval(format->interval, interval_, interval_ / 500)
                   ? S_OK : S_FALSE;
    }

    STDMETHODIMP EnumMediaTypes(IEnumMediaTypes** types) override {
        if (!types) return E_POINTER;
        auto make = [sink = ComPtr<Yuy2Sink>(this)](AM_MEDIA_TYPE*& item) {
            MediaType next(static_cast<AM_MEDIA_TYPE*>(CoTaskMemAlloc(sizeof(AM_MEDIA_TYPE))));
            if (!next) return E_OUTOFMEMORY;
            *next = {};
            const auto result = CopyMediaType(*next, *sink->type_);
            if (SUCCEEDED(result)) item = next.release();
            return result;
        };
        *types = new (std::nothrow) SingleEnumerator<IEnumMediaTypes, AM_MEDIA_TYPE, decltype(make)>(std::move(make));
        return *types ? S_OK : E_OUTOFMEMORY;
    }

    STDMETHODIMP QueryInternalConnections(IPin**, ULONG*) override { return E_NOTIMPL; }
    STDMETHODIMP EndOfStream() override { frames_.Fail(kEndOfStream); return S_OK; }
    STDMETHODIMP BeginFlush() override { flushing_ = true; return S_OK; }
    STDMETHODIMP EndFlush() override { flushing_ = false; return S_OK; }
    STDMETHODIMP NewSegment(REFERENCE_TIME, REFERENCE_TIME, double) override { return S_OK; }

    STDMETHODIMP GetAllocator(IMemAllocator** allocator) override {
        if (!allocator) return E_POINTER;
        if (!allocator_) {
            const HRESULT result = CoCreateInstance(CLSID_MemoryAllocator, nullptr, CLSCTX_INPROC_SERVER,
                                                    IID_PPV_ARGS(&allocator_));
            if (FAILED(result)) return result;
        }
        return allocator_.CopyTo(allocator);
    }

    STDMETHODIMP NotifyAllocator(IMemAllocator* allocator, BOOL) override {
        if (!allocator) return E_POINTER;
        allocator_ = allocator;
        return S_OK;
    }

    STDMETHODIMP GetAllocatorRequirements(ALLOCATOR_PROPERTIES*) override { return E_NOTIMPL; }

    STDMETHODIMP Receive(IMediaSample* sample) override {
        if (!sample) return E_POINTER;
        if (flushing_) return S_FALSE;
        if (state_ == State_Stopped) return VFW_E_WRONG_STATE;
        AM_MEDIA_TYPE* changed = nullptr;
        if (sample->GetMediaType(&changed) == S_OK) {
            MediaType changedType(changed);
            frames_.Fail(VFW_E_TYPE_NOT_ACCEPTED);
            return VFW_E_TYPE_NOT_ACCEPTED;
        }
        BYTE* data = nullptr;
        const long length = sample->GetActualDataLength();
        if (length <= 0 || length > sample->GetSize() || FAILED(sample->GetPointer(&data)) || !data) {
            frames_.Fail(E_FAIL);
            return E_FAIL;
        }
        frames_.Push({data, static_cast<std::size_t>(length)});
        return S_OK;
    }

    STDMETHODIMP ReceiveMultiple(IMediaSample** samples, long count, long* processed) override {
        if (!samples || !processed) return E_POINTER;
        *processed = 0;
        for (; *processed < count; ++*processed) {
            const auto result = Receive(samples[*processed]);
            if (result != S_OK) return result;
        }
        return S_OK;
    }

    STDMETHODIMP ReceiveCanBlock() override { return S_FALSE; }

private:
    std::atomic<ULONG> refs_{1};
    std::atomic<FILTER_STATE> state_{State_Stopped};
    std::atomic<bool> flushing_{};
    FrameQueue& frames_;
    MediaType type_;
    REFERENCE_TIME interval_;
    AM_MEDIA_TYPE connectedType_{};
    ComPtr<IPin> peer_;
    ComPtr<IMemAllocator> allocator_;
    ComPtr<IReferenceClock> clock_;
    IFilterGraph* graph_{}; // Weak. The graph owns the filter.
    wchar_t name_[MAX_FILTER_NAME]{L"YUY2 Sink"};
};
} // namespace

std::vector<Device> EnumerateDevices() {
    ComPtr<ICreateDevEnum> devices;
    Require(CoCreateInstance(CLSID_SystemDeviceEnum, nullptr, CLSCTX_INPROC_SERVER,
                            IID_PPV_ARGS(&devices)), "Create SystemDeviceEnum");
    ComPtr<IEnumMoniker> enumerator;
    const auto result = devices->CreateClassEnumerator(CLSID_VideoInputDeviceCategory, &enumerator, 0);
    Require(result, "Enumerate DirectShow video devices");
    if (result == S_FALSE) return {};
    std::vector<Device> found;
    ComPtr<IMoniker> moniker;
    while (enumerator->Next(1, &moniker, nullptr) == S_OK) {
        ComPtr<IPropertyBag> properties;
        if (FAILED(moniker->BindToStorage(nullptr, nullptr, IID_PPV_ARGS(&properties)))) continue;
        auto name = ReadProperty(*properties.Get(), L"FriendlyName");
        auto path = ReadProperty(*properties.Get(), L"DevicePath");
        std::transform(path.begin(), path.end(), path.begin(), [](wchar_t value) {
            return static_cast<wchar_t>(std::towlower(value));
        });
        found.push_back({std::move(moniker), std::move(name), path.find(L"vid_345f&pid_2131") != std::wstring::npos});
    }
    return found;
}

Capture::~Capture() {
    if (control_) control_->Stop();
    if (graph_ && output_) graph_->Disconnect(output_.Get());
    if (graph_ && input_) graph_->Disconnect(input_.Get());
}

CaptureFormat Capture::Start(const Device& device, int fps) {
    Require(CoCreateInstance(CLSID_FilterGraph, nullptr, CLSCTX_INPROC_SERVER,
                            IID_PPV_ARGS(&graph_)), "Create FilterGraph");
    Require(device.moniker->BindToObject(nullptr, nullptr, IID_PPV_ARGS(&source_)), "Bind capture device");
    Require(graph_->AddFilter(source_.Get(), L"Capture source"), "Add capture source");
    auto capture = FindCapturePin(*graph_.Get(), *source_.Get());
    output_ = capture.pin;
    const auto interval = (kTicksPerSecond + fps / 2) / fps;
    auto modes = ReadModes(*capture.config.Get());
    // Prefer an explicitly advertised interval to a range or a fractional mode.
    std::stable_partition(modes.begin(), modes.end(), [&](const Mode& mode) {
        const auto header = GetVideoHeader(*mode.type);
        return header && NearInterval(*header->interval, interval, 1);
    });

    HRESULT lastError = S_OK;
    for (auto& mode : modes) {
        const auto format = GetYuy2Format(*mode.type);
        if (!format || format->layout.width != kWidth || format->layout.height != kHeight) continue;
        if (mode.minInterval > 0 && mode.minInterval <= interval && interval <= mode.maxInterval) {
            *GetVideoHeader(*mode.type)->interval = interval;
        } else if (!NearInterval(format->interval, interval, interval / 500)) {
            continue;
        }

        lastError = capture.config->SetFormat(mode.type.get());
        if (FAILED(lastError)) continue;
        auto* requested = mode.type.get();
        auto* sink = new Yuy2Sink(frames_, std::move(mode.type), interval);
        sink_.Attach(sink);
        Require(sink_.As(&input_), "Query YUY2 input pin");
        Require(graph_->AddFilter(sink_.Get(), L"YUY2 sink"), "Add YUY2 sink");
        lastError = graph_->ConnectDirect(output_.Get(), input_.Get(), requested);
        if (SUCCEEDED(lastError)) {
            AM_MEDIA_TYPE connected{};
            Require(input_->ConnectionMediaType(&connected), "Read connected media type");
            const auto negotiated = GetYuy2Format(connected);
            FreeMediaType(connected);
            if (!negotiated) throw std::runtime_error("The connected format does not have a supported YUY2 layout.");
            frames_.Prepare(negotiated->layout);
            Require(graph_.As(&control_), "Query IMediaControl");
            Require(graph_.As(&events_), "Query IMediaEvent");
            Require(control_->Run(), "Start capture (close OBS, Desktop and Chrome first)");
            return *negotiated;
        }
        graph_->Disconnect(output_.Get());
        graph_->Disconnect(input_.Get());
        Require(graph_->RemoveFilter(sink_.Get()), "Remove unconnected YUY2 sink");
        input_.Reset();
        sink_.Reset();
    }
    Require(lastError, "Connect requested YUY2 mode (close OBS, Desktop and Chrome first)");
    throw std::runtime_error("No usable 1920x1080 YUY2 mode at the requested frame rate.");
}

HRESULT Capture::PollError() const {
    long event;
    LONG_PTR first, second;
    while (events_->GetEvent(&event, &first, &second, 0) == S_OK) {
        events_->FreeEventParams(event, first, second);
        if (event == EC_DEVICE_LOST) return VFW_E_NOT_CONNECTED;
        if (event == EC_ERRORABORT) return FAILED(static_cast<HRESULT>(first)) ? static_cast<HRESULT>(first) : E_FAIL;
        if (event == EC_COMPLETE) return kEndOfStream;
    }
    return frames_.Error();
}

void FrameQueue::Prepare(const Yuy2Layout& layout) {
    pending_.resize(layout.frameBytes);
    lengthDeclared_ = layout.lengthDeclared;
}

std::vector<BYTE> FrameQueue::ReaderBuffer() const {
    std::scoped_lock lock(mutex_);
    return std::vector<BYTE>(pending_.size());
}

void FrameQueue::Push(std::span<const BYTE> sample) {
    std::scoped_lock lock(mutex_);
    if (sample.size() < pending_.size() || (!lengthDeclared_ && sample.size() != pending_.size())) {
        if (SUCCEEDED(error_)) error_ = VFW_E_INVALIDMEDIATYPE;
        return;
    }
    std::memcpy(pending_.data(), sample.data(), pending_.size());
    ready_ = true;
}

bool FrameQueue::Take(std::vector<BYTE>& reader) {
    std::scoped_lock lock(mutex_);
    if (!ready_) return false;
    reader.swap(pending_);
    ready_ = false;
    return true;
}

void FrameQueue::Fail(HRESULT error) {
    std::scoped_lock lock(mutex_);
    if (SUCCEEDED(error_)) error_ = error;
}

HRESULT FrameQueue::Error() const {
    std::scoped_lock lock(mutex_);
    return error_;
}
