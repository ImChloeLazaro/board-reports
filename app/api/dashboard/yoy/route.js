import { getYoYData } from "@/lib/data/dashboard"

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const month = searchParams.get("month")

  const data = await getYoYData(month)
  return Response.json(data)
}
