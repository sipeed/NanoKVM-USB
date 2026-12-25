#include "directshow.hpp"

#include <chrono>
#include <cstdio>
#include <fcntl.h>
#include <io.h>
#include <stdexcept>
#include <string_view>

namespace {
using Clock = std::chrono::steady_clock;

// One line per camera, without exposing the USB path or serial number.
// Names are passed back as a single argument, never through a shell.
void ListDevices(const std::vector<Device>& devices) {
    for (const auto& device : devices) {
        const auto& name = device.name;
        if (name.empty() || name.find_first_of(L"\r\n") != std::wstring::npos) continue;
        const auto size = WideCharToMultiByte(CP_UTF8, 0, name.c_str(), -1, nullptr, 0, nullptr, nullptr);
        if (!size) continue;
        std::string utf8(size, '\0');
        WideCharToMultiByte(CP_UTF8, 0, name.c_str(), -1, utf8.data(), size, nullptr, nullptr);
        std::printf("%c%s\n", device.nanoKvm ? '+' : '-', utf8.c_str());
    }
}

const Device& SelectDevice(const std::vector<Device>& devices, std::wstring_view name) {
    const Device* match = nullptr;
    for (const auto& device : devices) {
        if (!device.nanoKvm || device.name != name) continue;
        if (match) throw std::runtime_error("Multiple NanoKVM devices have the same name.");
        match = &device;
    }
    if (!match) throw std::runtime_error("Selected NanoKVM device is unavailable.");
    return *match;
}

struct ComSession {
    ComSession() {
        if (FAILED(CoInitializeEx(nullptr, COINIT_MULTITHREADED))) {
            throw std::runtime_error("Could not initialize COM.");
        }
    }
    ~ComSession() { CoUninitialize(); }
};

// The parent requests one frame by sending 'R'. Only the latest frame is retained
// while it is busy. The first four bytes report the DirectShow frame interval.
void StreamPipe(const Device& device, int fps) {
    if (_setmode(_fileno(stdin), _O_BINARY) == -1 || _setmode(_fileno(stdout), _O_BINARY) == -1) {
        throw std::runtime_error("Could not configure the capture pipes.");
    }
    Capture capture;
    const auto format = capture.Start(device, fps);
    const auto interval = static_cast<std::uint32_t>(format.interval);
    const auto write = [](const void* data, std::size_t size) {
        if (std::fwrite(data, 1, size, stdout) != size) throw std::runtime_error("Capture pipe is closed.");
    };
    const auto flush = [] {
        if (std::fflush(stdout) != 0) throw std::runtime_error("Capture pipe is closed.");
    };
    write(&interval, sizeof(interval));
    flush();

    auto frame = capture.Frames().ReaderBuffer();
    for (int command; (command = std::getc(stdin)) != EOF;) {
        if (command == 'q') break;
        if (command != 'R') throw std::runtime_error("Invalid capture pipe request.");
        const auto deadline = Clock::now() + std::chrono::seconds(4);
        while (!capture.Frames().Take(frame)) {
            if (FAILED(capture.PollError()) || Clock::now() >= deadline) {
                throw std::runtime_error("DirectShow stopped delivering YUY2 frames.");
            }
            Sleep(2);
        }
        if (!WritePackedYuy2(frame, format.layout, write)) {
            throw std::runtime_error("Invalid YUY2 frame layout.");
        }
        flush();
    }
}
} // namespace

int wmain(int argc, wchar_t** argv) {
    try {
        ComSession com;
        const auto devices = EnumerateDevices();
        if (argc == 2 && std::wstring_view(argv[1]) == L"--list") {
            ListDevices(devices);
            return 0;
        }
        if (argc != 4 || std::wstring_view(argv[1]) != L"--pipe" ||
            (std::wstring_view(argv[3]) != L"30" && std::wstring_view(argv[3]) != L"60")) {
            throw std::runtime_error("Usage: nanokvm-yuy2 --list | --pipe DEVICE 30|60");
        }
        StreamPipe(SelectDevice(devices, argv[2]), std::wstring_view(argv[3]) == L"60" ? 60 : 30);
        return 0;
    } catch (const std::exception& error) {
        std::fprintf(stderr, "%s\n", error.what());
        return 1;
    }
}
