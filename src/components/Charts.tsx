import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type TrendPoint = { day: string; rate: number; previous: number }

const chartTooltip = {
  contentStyle: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    fontSize: 12,
  },
}

export function AttendanceTrendChart({
  data,
  height = 220,
  mode = 'area',
}: {
  data: TrendPoint[]
  height?: number
  mode?: 'area' | 'bar'
}) {
  const axisStyle = { fill: 'var(--muted)', fontSize: 10 }

  return (
    <div className="shared-chart" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {mode === 'bar' ? (
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={5}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 5" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={axisStyle} dy={9} />
            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={axisStyle} tickFormatter={(value: number) => `${value}%`} />
            <Tooltip {...chartTooltip} formatter={(value) => [`${value}%`, '']} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 10, paddingTop: 12 }} />
            <Bar dataKey="rate" name="This week" fill="#7566dd" radius={[5, 5, 0, 0]} />
            <Bar dataKey="previous" name="Last week" fill="#d9d5e8" radius={[5, 5, 0, 0]} />
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ top: 8, right: 5, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="shared-attendance-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7868e8" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#7868e8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 5" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={axisStyle} dy={9} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={axisStyle} tickFormatter={(value: number) => `${value}%`} />
            <Tooltip {...chartTooltip} formatter={(value) => [`${value}%`, 'Attendance']} />
            <Area type="monotone" dataKey="previous" stroke="#c9c4dd" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
            <Area type="monotone" dataKey="rate" stroke="#7566dd" strokeWidth={2.5} fill="url(#shared-attendance-fill)" activeDot={{ r: 5, fill: '#7566dd', stroke: 'var(--surface)', strokeWidth: 3 }} />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
