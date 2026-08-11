export default defineEventHandler(async (event): Promise<GlobalListsResponse> => {
  return await getGlobalLists(event);
});
