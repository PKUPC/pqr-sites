import { describe, expect, it } from 'vitest';
import { canBrowserPrint } from '../../src/sites/three-elimination/components/usePrintLayout';

const printFn = () => {};

describe('canBrowserPrint', () => {
  it('allows standard desktop and mobile system browsers', () => {
    expect(
      canBrowserPrint(
        { print: printFn },
        {
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36',
        },
      ),
    ).toBe(true);
    expect(
      canBrowserPrint(
        { print: printFn },
        {
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
          maxTouchPoints: 5,
        },
      ),
    ).toBe(true);
    expect(
      canBrowserPrint(
        { print: printFn },
        {
          userAgent:
            'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36',
          maxTouchPoints: 5,
        },
      ),
    ).toBe(true);
    expect(
      canBrowserPrint(
        { print: printFn },
        {
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/134.0.0.0 Mobile/15E148 Safari/604.1',
          maxTouchPoints: 5,
        },
      ),
    ).toBe(true);
  });

  it('hides printing when window.print is unavailable or in standalone/in-app webviews', () => {
    expect(canBrowserPrint({}, { userAgent: 'Mozilla/5.0 Chrome/134.0.0.0 Safari/537.36' })).toBe(
      false,
    );
    expect(
      canBrowserPrint(
        { print: printFn },
        {
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
          standalone: true,
        },
      ),
    ).toBe(false);
    for (const ua of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50',
      'Mozilla/5.0 (Linux; Android 14; Mobile; wv) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 QQ/9.0.0',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 TIM/4.0.0',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
      'Mozilla/5.0 (Linux; U; Android 14; zh-CN) AppleWebKit/537.36 MQQBrowser/15.0 Mobile Safari/537.36',
      'Mozilla/5.0 (Linux; U; Android 14; zh-CN) AppleWebKit/537.36 UCBrowser/16.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (Linux; U; Android 14; zh-CN) AppleWebKit/537.36 Quark/7.0.0 Mobile Safari/537.36',
    ]) {
      expect(canBrowserPrint({ print: printFn }, { userAgent: ua, maxTouchPoints: 5 }), ua).toBe(
        false,
      );
    }
  });
});
