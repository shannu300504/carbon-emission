import EmissionChart from "../components/EmissionChart";

export default function Chart({ activities }) {
  return (
    <>
      <h1>Emission Chart</h1>

      <div className="card">
        <EmissionChart activities={activities}/>
      </div>
    </>
  );
}
