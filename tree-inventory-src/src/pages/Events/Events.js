import { useEffect, useState } from "react";
import "./events.scss";
import { getEvents } from "../../components/api/api";
import EventRegistrationModal from "../../components/EventRegistrationModal/EventRegistrationModal";
import Button from "components/Button/Button";
import Loader from "../../components/Loader";
import eventsHero from "../../assets/images/events.png";

const formatDateWithWeekday = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
};

const EventCard = ({ event, onReserve }) => {
  const eventName = event.NAME || event.name;
  const description = event.DESCRIPTION || event.description;
  const date = event.DATE || event.date;
  const time = event.TIME || event.time;
  const location = event.LOCATION || event.location;
  const reservationCost = event["RESERVATION COST"] || event.reservationCost;
  const formattedDate = formatDateWithWeekday(date) || date;

  return (
    <div className="event-card">
      <div className="event-card-content">
        <h2 className="event-card-title">{eventName}</h2>
        {date && (
          <div className="event-card-date-container">
            <p className="event-card-date">
              {formattedDate}
            </p>
            <p className="event-card-time">
              {time ? ` at ${time}` : ""}
            </p>
          </div>
        )}
        {location && <p className="event-card-location">{location}</p>}
        {description && (
          <p className="event-card-description">{description}</p>
        )}
        {reservationCost > 0 && (
          <p className="event-card-retainer">
            ${parseFloat(reservationCost).toFixed(2)} CAD
          </p>
        )}
        <Button
          variant="secondary"
          className="event-card-reserve"
          disabled={false}
          onClick={() => onReserve(event)}
        >
          Reserve spot
        </Button>
      </div>
    </div>
  );
};

function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const fetchEvents = async () => {
      const data = await getEvents();
      console.log(data);
      setEvents(Array.isArray(data) ? data : []);
      setLoading(false);
    };
    fetchEvents();
  }, []);

  const handleReserve = (event) => {
    setSelectedEvent(event);
    setModalOpen(true);
  };

  const handleRegistrationSuccess = () => {
    setModalOpen(false);
    setSelectedEvent(null);
  };

  if (loading) {
    return (
      <div className="events">
        <Loader hasHeader={true} />
      </div>
    );
  }

  return (
    <div className="events">
      <div className="content-container">
        <div className="events-hero">
          <div className="events-hero-title-container">
            <img src={eventsHero} alt="Events Hero" className="events-hero-image" />
            <h1 className="events-title">Upcoming Events</h1>
          </div>
          <p className="events-description">
            We host a variety of community events! There’s always something fun happening and everyone is welcome!
          </p>

          <p className="events-description">
            We strive to keep things accessible, with most events offered on a sliding scale so everyone can join in.
          </p>
        </div>
        {events.length === 0 ? (
          <p className="events-empty">No events at the moment. Check back soon!</p>
        ) : (
          <div className="events-grid">
            {events.map((event) => (
              <EventCard
                key={event.NAME || event.name || Math.random()}
                event={event}
                onReserve={handleReserve}
              />
            ))}
          </div>
        )}
      </div>
      <EventRegistrationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        event={selectedEvent}
        onSuccess={handleRegistrationSuccess}
      />
    </div>
  );
}

export default Events;
