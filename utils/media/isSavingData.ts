// https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation/saveData
export const isSavingData = () => !!navigator.connection?.saveData;
