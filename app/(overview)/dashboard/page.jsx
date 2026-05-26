import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
  CardTitle,
} from "@/components/ui/card"
import { ChartLineDefault } from "@/components/charts/line-graph"

const Page = async () => {
  return (
    <Card className="h-full rounded-none border-0 shadow-none flex flex-col">
      <CardHeader className="shrink-0">
        <CardTitle>Dashboard — YoY (Actual + Forecast vs Budget)</CardTitle>
        <CardDescription>Full-year P&L view.</CardDescription>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <Card>
            <CardHeader>
              <CardTitle>Full Year Net Profit</CardTitle>
            </CardHeader>
            <CardContent>
            </CardContent>
          </Card>
          <ChartLineDefault
            title="Revenue vs Budget"
            description="January - June 2024"
            trend="Trending up by 5.2% this month"
            note="Showing total revenue for the last 6 months"
          />
        </div>

        {/* Add more rows of charts here as needed */}
      </CardContent>
    </Card>
  )
}

export default Page