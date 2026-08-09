export default defineEventHandler(async (event): Promise<MachineStatsResponse> => {
  const { ip } = getQuery(event);
  if (typeof ip !== 'string' || !ip) {
    return {
      configured: true,
      reachable: false,
      ip: null,
      error: 'Missing machine IP',
      today: null,
      allTime: null,
    };
  }
  return await getMachineStats(event, ip);
});
