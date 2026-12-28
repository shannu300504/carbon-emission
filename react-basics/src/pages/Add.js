import AddActivity from "../components/AddActivity";

export default function Add({ refresh }) {
  return (
    <>
      <h1>Add Activity</h1>

      <div className="card">
        <AddActivity refreshActivities={refresh}/>
      </div>
    </>
  );
}
