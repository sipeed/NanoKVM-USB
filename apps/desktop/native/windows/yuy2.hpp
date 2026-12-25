#pragma once

#include <cstddef>
#include <cstdint>
#include <span>

struct Yuy2Layout {
    int width{};
    int height{};
    int stride{};
    int left{};
    int top{};
    std::size_t frameBytes{};
    bool lengthDeclared{};
};

template <typename Write>
bool WritePackedYuy2(std::span<const std::uint8_t> input, const Yuy2Layout& layout, Write write) {
    if (layout.width <= 0 || layout.height <= 0 || layout.stride <= 0 ||
        layout.left < 0 || layout.top < 0 || (layout.width | layout.left) % 2 != 0 ||
        input.size() < layout.frameBytes) {
        return false;
    }

    const auto width = static_cast<std::size_t>(layout.width);
    const auto height = static_cast<std::size_t>(layout.height);
    const auto stride = static_cast<std::size_t>(layout.stride);
    const auto left = static_cast<std::size_t>(layout.left);
    const auto top = static_cast<std::size_t>(layout.top);
    if (left + width > stride / 2 || top + height > layout.frameBytes / stride) return false;

    const auto rowBytes = width * 2;
    const auto* source = input.data() + top * stride + left * 2;
    if (stride == rowBytes) {
        write(source, rowBytes * height);
    } else {
        for (std::size_t row = 0; row < height; ++row) write(source + row * stride, rowBytes);
    }
    return true;
}
