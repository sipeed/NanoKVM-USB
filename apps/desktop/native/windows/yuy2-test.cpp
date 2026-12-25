#include "yuy2.hpp"

#include <array>
#include <cstdio>
#include <vector>

int main() {
    // Two visible YUY2 rows, starting at pixel 2, row 1. Each source row is 12 bytes.
    const Yuy2Layout cropped{2, 2, 12, 2, 1, 36, true};
    const std::array<std::uint8_t, 36> input{
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 16, 128, 235, 90, 0, 0, 0, 0,
        0, 0, 0, 0, 235, 64, 16, 128, 0, 0, 0, 0
    };
    const std::vector<std::uint8_t> expected{16, 128, 235, 90, 235, 64, 16, 128};
    std::vector<std::uint8_t> output;
    int writes = 0;
    const auto write = [&](const std::uint8_t* data, std::size_t size) {
        output.insert(output.end(), data, data + size);
        ++writes;
    };

    if (!WritePackedYuy2(input, cropped, write) || output != expected || writes != 2) {
        std::fputs("The cropped rows were not packed in YUY2 byte order.\n", stderr);
        return 1;
    }
    output.clear();
    writes = 0;
    const Yuy2Layout packed{2, 2, 4, 0, 0, 8, true};
    if (!WritePackedYuy2(expected, packed, write) || output != expected || writes != 1) {
        std::fputs("An already packed frame did not pass through intact.\n", stderr);
        return 1;
    }
    const Yuy2Layout invalidCrop{2, 2, 12, 1, 1, 36, true};
    if (WritePackedYuy2(std::span(input).first(35), cropped, write) ||
        WritePackedYuy2(input, invalidCrop, write) || writes != 1) {
        std::fputs("A truncated or misaligned frame was accepted.\n", stderr);
        return 1;
    }
    return 0;
}
