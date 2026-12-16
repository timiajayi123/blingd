// Cart snapshots are optional and accepted untrusted personal data.
// Keep the endpoint compatible with older clients without writing to Appwrite.
export async function POST() {
  return Response.json({ success: true, recorded: false });
}
