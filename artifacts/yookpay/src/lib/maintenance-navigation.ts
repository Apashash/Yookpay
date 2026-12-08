export function shouldRedirectToMaintenance(location: string): boolean {
  return location !== "/";
}
