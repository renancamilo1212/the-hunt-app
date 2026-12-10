# Shift/Ctrl/Alt + Numpad Enter hotkey for The Hunt App. Windows' RegisterHotKey can't tell Numpad Enter from the main Enter,
# so this low-level keyboard hook watches for that one combo only, swallows it and prints "hit". It never reads, logs or sends any other key.
# HDM_MODS (env): 1 = Shift, 2 = Ctrl, 4 = Alt, added together.
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class HdmHook {
  delegate IntPtr Proc(int n, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Proc p, IntPtr h, uint t);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string n);
  [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr h; public uint m; public IntPtr w; public IntPtr l; public uint t; public int x; public int y; }
  static Proc keep; static IntPtr hook; static int mods; static bool down;
  static IntPtr Cb(int n, IntPtr w, IntPtr l) {
    if (n >= 0 && Marshal.ReadInt32(l) == 13 && (Marshal.ReadInt32(l, 8) & 1) != 0) {
      int m = (GetAsyncKeyState(0x10) < 0 ? 1 : 0) | (GetAsyncKeyState(0x11) < 0 ? 2 : 0) | (GetAsyncKeyState(0x12) < 0 ? 4 : 0);
      bool press = (int)w == 0x100 || (int)w == 0x104;
      if (m == mods || (!press && down)) { if (press && !down) Console.WriteLine("hit"); down = press; return (IntPtr)1; }
    }
    return CallNextHookEx(hook, n, w, l);
  }
  public static void Run(int m) { mods = m; keep = Cb; hook = SetWindowsHookEx(13, keep, GetModuleHandle(null), 0); Console.WriteLine("ready"); MSG msg; while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {} }
}
'@
[HdmHook]::Run([int]$env:HDM_MODS)
