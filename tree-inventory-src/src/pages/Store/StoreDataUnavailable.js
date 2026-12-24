import { useDispatch } from "react-redux";
import Button from "../../components/Button/Button";
import { fetchStoreData } from "../../__redux/slices/StoreSlice";

const StoreDataUnavailable = () => {
  const dispatch = useDispatch();

  return (
    <div className="store-unavailable" role="alert">
      <p>
        We could not load the store catalog right now. Inventory and prices may
        be unavailable until the connection is restored.
      </p>
      <Button type="button" onClick={() => dispatch(fetchStoreData())}>
        Try again
      </Button>
    </div>
  );
};

export default StoreDataUnavailable;