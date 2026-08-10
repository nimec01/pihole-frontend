export default defineEventHandler(async (event): Promise<MachineDomainRulesResponse> => {
  const { ip, type, domain } = await readBody<{ ip?: string; type?: string; domain?: string }>(event);
  if (typeof ip !== 'string' || !ip) {
    return missingRulesIpResponse();
  }
  if (type !== 'block' && type !== 'allow') {
    return invalidRequestResponse(ip, 'Invalid rule type');
  }
  return await addMachineRule(event, ip, type, typeof domain === 'string' ? domain : '');
});
