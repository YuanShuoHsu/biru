// https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation/saveData
interface Navigator {
  readonly connection?: { readonly saveData?: boolean };
}
