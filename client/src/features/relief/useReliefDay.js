import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAsync } from '../../hooks/useAsync';
import { getReliefDay } from '../../services/reliefService';
import { lastSchoolDay, toISODate } from '../../utils/dates';
import { buildReliefItems } from './reliefItems';

function parseDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Loads one day's reliefs (date from ?date=, default latest school day) and builds the rows. */
export function useReliefDay() {
  const [params] = useSearchParams();
  const latest = useMemo(() => lastSchoolDay(), []);
  const date = useMemo(() => parseDate(params.get('date')) ?? latest, [params, latest]);
  const iso = toISODate(date);
  const state = useAsync(() => getReliefDay(date), [iso]);
  const items = useMemo(() => buildReliefItems(state.data), [state.data]);
  return { ...state, date, iso, latest, items };
}
