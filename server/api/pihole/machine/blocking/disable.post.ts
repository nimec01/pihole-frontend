export default defineEventHandler(async (event): Promise<MachineBlockingResponse> => {
  const { ip, seconds } = await readBody<{ ip?: string; seconds?: number }>(event);
  if (typeof ip !== 'string' || !ip) {
    return missingIpResponse();
  }
  return await setMachineBlocking(event, ip, 'disable', clampDisableSeconds(seconds));
});
