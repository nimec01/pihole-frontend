export default defineEventHandler(async (event): Promise<MachineBlockingResponse> => {
  const { ip } = getQuery(event);
  if (typeof ip !== 'string' || !ip) {
    return missingIpResponse();
  }
  return await getMachineBlockingStatus(event, ip);
});
