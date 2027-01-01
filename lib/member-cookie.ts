// Tells the page menu that this device is signed in, so it can show "Dashboard" instead of "Sign in". It holds only "1", is set
// and removed together with the real sign in cookie (lib/session.ts), and gives access to nothing.
export const MEMBER_COOKIE = "mf_member";
