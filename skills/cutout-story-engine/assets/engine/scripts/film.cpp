#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

struct Cue {
    int frame, length;
    std::string type, actor, value;
    bool active(int f) const { return frame <= f && f < frame + length; }
};

#include "film.hpp"

int main(int argc, char** argv) {
#ifdef _WIN32
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    if (argc == 2) {
        std::ifstream mix("mix.f32", std::ios::binary);
        if (!mix) return 1;
        std::cout << mix.rdbuf();
        return !std::cout.flush();
    }
    if (argc != 7) return 2;
    const std::string id = argv[1];
    const int w = std::stoi(argv[2]), h = std::stoi(argv[3]), total = std::stoi(argv[4]);
    const int first = std::stoi(argv[5]), count = std::stoi(argv[6]);
    const char* preview = std::getenv("CUTOUT_PREVIEW");
    std::ifstream input((preview && *preview == '1' ? "preview-" : "shot-") + id + ".txt");
    if (!input) return 1;
    std::vector<Cue> cues;
    Cue c;
    while (input >> c.frame >> c.length >> c.type >> c.actor) {
        input.get();
        std::getline(input, c.value);
        cues.push_back(c);
    }
    std::vector<unsigned char> rgb(std::size_t(w) * h * 3);
    for (int f = first; f < first + count; ++f) {
        paint(id, w, h, total, f, cues, rgb.data());
        if (std::fwrite(rgb.data(), 1, rgb.size(), stdout) != rgb.size()) return 1;
    }
    return std::fflush(stdout) != 0;
}
