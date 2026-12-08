// The home page teaches no language, but code it shares with the sites imports `@language` (for example the API
// helper builds '/languages/<code>/...' paths). This stands in so those imports resolve; the home page never calls
// a per-language endpoint.
export default { code: 'all', name: 'All languages' };
