export default defineEventHandler(async (event): Promise<MachineDomainRulesResponse> => {
  const { ip } = getQuery(event);
  if (typeof ip !== 'string' || !ip) {
    return missingRulesIpResponse();
  }
  return await getMachineDomainRules(event, ip);
});
