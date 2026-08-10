export default defineEventHandler(async (event): Promise<MachineDomainRulesResponse> => {
  const { ip, type, domain } = getQuery(event);
  if (typeof ip !== 'string' || !ip) {
    return missingRulesIpResponse();
  }
  if (type !== 'block' && type !== 'allow') {
    return invalidRequestResponse(ip, 'Invalid rule type');
  }
  return await removeMachineRule(event, ip, type, typeof domain === 'string' ? domain : '');
});
