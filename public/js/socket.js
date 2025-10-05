export function createWS() {
  // ✅ Connect to the same origin and path /ws
  return new WebSocket(`ws://${window.location.host}/ws`);
}