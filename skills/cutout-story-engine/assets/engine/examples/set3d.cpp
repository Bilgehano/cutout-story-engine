// A covered walkway. Adapt the geometry and lighting to the selected study.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

struct Color { float r, g, b; };

Color hex(const char* text) {
  const auto n = std::strtoul(text + 1, nullptr, 16);
  return {float(n >> 16), float((n >> 8) & 255), float(n & 255)};
}

Color mix(Color a, Color b, float t) {
  t = std::fmax(0.f, std::fmin(1.f, t));
  return {a.r + t * (b.r - a.r), a.g + t * (b.g - a.g), a.b + t * (b.b - a.b)};
}

float fraction(float x) { return x - std::floor(x); }

int main(int argc, char** argv) {
  if (argc != 10) return 1;
#ifdef _WIN32
  _setmode(_fileno(stdout), _O_BINARY);
#endif
  const int w = std::atoi(argv[1]), h = std::atoi(argv[2]), frames = std::atoi(argv[3]);
  const bool night = !std::strcmp(argv[4], "night");
  const Color sun = !std::strcmp(argv[4], "sunset") ? Color{255, 175, 105} : Color{255, 248, 214};
  const Color sky = mix(hex(argv[9]), sun, night ? .23f : .7f);
  const Color trim = mix(hex(argv[5]), hex(argv[7]), .4f);
  const Color wall = mix(hex(argv[6]), sky, night ? .3f : .62f);
  const Color tile = mix(hex(argv[8]), sky, .55f);
  auto row = new unsigned char[3 * w];
  for (int frame = 0; frame < frames; ++frame) {
    const float phase = 6.2831853f * frame / frames;
    for (int y = 0; y < h; ++y) {
      const float dy = (h * .45f - y - .5f) / w;
      for (int x = 0; x < w; ++x) {
        // Intersect a perspective ray with the nearest wall, floor or ceiling.
        const float dx = (x + .5f) / w - .5f;
        const float side = 2.4f / std::fmax(.0001f, std::fabs(dx));
        const float plane = (dy > 0 ? 2.9f : 1.6f) / std::fmax(.0001f, std::fabs(dy));
        const float z = std::fmin(side, plane);
        const float u = dx * z, v = dy * z;
        const float bay = fraction(z / 3.f);
        const float beam = .5f + .5f * std::sin(phase + z * 1.5f);
        Color color = sky;
        if (z < 22.f) {
          if (side < plane) {
            color = mix(wall, trim, dx > 0 ? .2f : 0.f);
            if (v > -.75f && v < 1.8f) color = mix(wall, sky, .55f + .3f * beam);
            if (bay < .09f || v < -1.4f) color = trim;
            if (bay < .018f && v > -.9f) color = sun;
          } else if (dy > 0) {
            color = mix(wall, trim, .35f);
            if (bay < .06f) color = trim;
            if (std::fabs(u) < 1.8f && bay > .23f && bay < .72f) color = mix(sky, sun, beam);
          } else {
            color = mix(tile, wall, .16f * std::floor(fraction(u * .5f) * 2));
            if (fraction(u) < .013f || fraction(z) < .012f) color = mix(color, trim, .45f);
            const float reflection = std::fabs(u) - 1.45f + .06f * std::sin(z * 55.f + phase);
            color = mix(color, sun, (.12f + .42f * beam) / (1.f + 7.f * reflection * reflection));
          }
          color = mix(color, sky, z * z / 540.f);
        }
        row[x * 3] = color.r;
        row[x * 3 + 1] = color.g;
        row[x * 3 + 2] = color.b;
      }
      if (std::fwrite(row, 3, w, stdout) != static_cast<size_t>(w)) return 2;
    }
  }
  delete[] row;
  return 0;
}
