export default defineEventHandler(async (event): Promise<PiholeOverviewResponse> => {
  return await getPiholeOverview(event);
});
