import ActivityList from "../components/ActivityList";

export default function Table({ activities, refresh }) {
  return (
    <>
      <h1>Activity Table</h1>

      <div className="card">
        <ActivityList
          activities={activities}
          refreshActivities={refresh}
        />
      </div>
    </>
  );
}
