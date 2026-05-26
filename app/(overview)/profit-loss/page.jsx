import prisma from "@/lib/db"
const Page = async () => {

  const user = await prisma.user.findMany();
  return (
    <div>
      <h1>Profit & Loss</h1>
      {
        user.length > 0 ? (
          user.map((u) => (
            <div key={u.id}>
              <p>{u.name}</p>
            </div>
          ))
        ) : (
          <p>No data available</p>
        )
      }
    </div>
  )
}

export default Page