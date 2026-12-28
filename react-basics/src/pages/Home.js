export default function Home({ total }) {
  return (
    <>
      <h1>Dashboard</h1>

      <div className="card">
        <h2>Total Emission</h2>
        <h1>{total.toFixed(2)} kg CO₂</h1>
      </div>
    </>
  );
}
