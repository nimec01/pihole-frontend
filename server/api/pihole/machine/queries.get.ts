export default defineEventHandler(async (event): Promise<PiholeQueryLogResponse> => {
  const { ip, status, search, cursor } = getQuery(event);
  if (typeof ip !== 'string' || !ip) {
    return {
      configured: true,
      reachable: false,
      ip: null,
      error: 'Missing machine IP',
      entries: [],
      recordsTotal: 0,
      recordsFiltered: 0,
      recordsRemaining: 0,
      hasMore: false,
    };
  }

  const statusFilter = status === 'blocked' || status === 'allowed' ? status : undefined;
  const searchTerm = typeof search === 'string' ? search.trim().slice(0, 200) : undefined;
  const cursorNum = typeof cursor === 'string' && /^\d+$/.test(cursor) ? Number(cursor) : undefined;

  return await getMachineQueryLog(event, ip, {
    status: statusFilter,
    search: searchTerm || undefined,
    cursor: cursorNum,
  });
});
