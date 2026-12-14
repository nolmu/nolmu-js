# Nolmu for JavaScript and TypeScript

[Nolmu](https://nolmu.com) gives every app links like `https://brewbird.nolmu.link/winter` that open the
right screen on iPhone and Android, still work after an App Store or Play install, and open from inside
Instagram, TikTok and Gmail. This repository holds the two JavaScript packages.

| Package | Use it in | Guide |
| --- | --- | --- |
| [`@nolmu/react-native`](packages/react-native) | Your Expo or React Native app: open the right screen from a link, installed or not | [Expo guide](https://docs.nolmu.com/docs/sdks/expo) |
| [`@nolmu/api`](packages/api) | Your server: create and manage links and read analytics through the REST API | [API reference](https://docs.nolmu.com/docs/api) |

Building with Flutter? Use [`nolmu` on pub.dev](https://pub.dev/packages/nolmu).

**Status:** 0.1.0, the first public release of both packages. Docs: https://docs.nolmu.com

## Develop

```bash
npm install
npm run typecheck
npm test
npm run build
```

[`example/`](example) is an Expo app that uses `@nolmu/react-native`. Issues and pull requests are welcome.
Report security problems privately: see [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Tahir Alvi (Nolmu). Each package ships its
own copy of the license.

You can use, change and ship this code in free and commercial software. If you share the source or a
modified copy, keep the copyright notice and the license text with it. The software comes with no
warranty. The license gives no rights to the Nolmu name or logo, and the Nolmu service is covered by the
[Terms of Service](https://nolmu.com/terms).
