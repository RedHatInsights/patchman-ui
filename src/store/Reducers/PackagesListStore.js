import { storeListDefaults } from '../../Utilities/constants';
import * as ActionTypes from '../ActionTypes';
import { changeFilters, fetchFulfilled, fetchPending, fetchRejected } from './HelperReducers';

// Filter defaults are applied by the Packages page on fresh visits (empty URL) only.
// Seeding them here would re-apply them on reload after the user cleared the filter,
// because URL params merge over the initial state.
const initialStore = { ...storeListDefaults, queryParams: { filter: {} } };

export const PackagesListStore = (state = initialStore, action) => {
  let newState = { ...state };
  switch (action.type) {
    case ActionTypes.FETCH_PACKAGES_LIST + '_PENDING':
      return fetchPending(newState);

    case ActionTypes.FETCH_PACKAGES_LIST + '_FULFILLED':
      return fetchFulfilled(newState, action);

    case ActionTypes.FETCH_PACKAGES_LIST + '_REJECTED':
      return fetchRejected(newState, action);

    case ActionTypes.CHANGE_PACKAGES_LIST_PARAMS:
      return changeFilters(newState, action);

    case ActionTypes.TRIGGER_GLOBAL_FILTER:
      return changeFilters(newState, action);

    default:
      return state;
  }
};
