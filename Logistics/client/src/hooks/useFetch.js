import { useCallback, useEffect, useState } from "react";

// Loads data when the page opens, and again when `key` changes or reload() is called.
//
//   const { data, loading, error, reload } = useFetch(() => listShipments(filters), JSON.stringify(filters));
//
// `loader` is a function that returns a promise.
// `key` is a string that changes when the data must be loaded again (for example the filters).
export default function useFetch(loader, key = "") {
    const [tick, setTick] = useState(0);
    const [result, setResult] = useState({ requestKey: null, data: null, error: "" });
    const requestKey = `${key}|${tick}`;

    useEffect(() => {
        let ignore = false; // true when the page changed before the answer came back

        loader()
            .then((data) => {
                if (!ignore) setResult({ requestKey, data, error: "" });
            })
            .catch((error) => {
                if (!ignore) setResult({ requestKey, data: null, error: error.message });
            });

        return () => {
            ignore = true;
        };
        // `loader` is a new function on every render, so only requestKey decides when to reload.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestKey]);

    const reload = useCallback(() => setTick((value) => value + 1), []);

    return {
        data: result.data,
        error: result.error,
        loading: result.requestKey !== requestKey,
        reload,
    };
}
