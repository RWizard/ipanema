/** Next вызывает это один раз при запуске, до первого запроса. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { start } = await import("./start");
  await start();
}
