export default defineEventHandler(async (event): Promise<MachineIpResponse> => {
  return await detectMachineIps(event);
});
