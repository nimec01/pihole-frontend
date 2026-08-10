export default defineEventHandler(async (event): Promise<MachineBlockingResponse> => {
  const { ip } = await readBody<{ ip?: string }>(event);
  if (typeof ip !== 'string' || !ip) {
    return missingIpResponse();
  }
  return await setMachineBlocking(event, ip, 'enable', null);
});
