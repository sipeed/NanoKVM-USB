#pragma once

#include "yuy2.hpp"

#include <windows.h>
#include <dshow.h>
#include <wrl/client.h>

#include <mutex>
#include <string>
#include <vector>

struct Device {
    Microsoft::WRL::ComPtr<IMoniker> moniker;
    std::wstring name;
    bool nanoKvm;
};

struct CaptureFormat {
    Yuy2Layout layout;
    REFERENCE_TIME interval;
};

class FrameQueue {
public:
    void Prepare(const Yuy2Layout& layout);
    std::vector<BYTE> ReaderBuffer() const;
    void Push(std::span<const BYTE> sample);
    bool Take(std::vector<BYTE>& reader);
    void Fail(HRESULT error);
    HRESULT Error() const;

private:
    mutable std::mutex mutex_;
    std::vector<BYTE> pending_;
    HRESULT error_{S_OK};
    bool ready_{};
    bool lengthDeclared_{};
};

std::vector<Device> EnumerateDevices();

class Capture {
public:
    Capture() = default;
    ~Capture();
    Capture(const Capture&) = delete;
    Capture& operator=(const Capture&) = delete;

    CaptureFormat Start(const Device& device, int fps);
    HRESULT PollError() const;
    FrameQueue& Frames() { return frames_; }

private:
    FrameQueue frames_;
    Microsoft::WRL::ComPtr<IGraphBuilder> graph_;
    Microsoft::WRL::ComPtr<IBaseFilter> source_, sink_;
    Microsoft::WRL::ComPtr<IPin> output_, input_;
    Microsoft::WRL::ComPtr<IMediaControl> control_;
    Microsoft::WRL::ComPtr<IMediaEvent> events_;
};
