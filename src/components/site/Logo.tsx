/** Logo als kleines Rundquadrat. Die Datei liegt in /public/logo.png (im Admin austauschbar durch eine Medien URL). */
export default function Logo({ size = 36 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.png" alt="" width={size} height={size} style={{ borderRadius: size * 0.24, display: "block" }} />;
}
