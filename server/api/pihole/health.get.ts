export default defineEventHandler(async (event): Promise<PiholeHealth> => {
  return await checkPiholeHealth(event);
});
