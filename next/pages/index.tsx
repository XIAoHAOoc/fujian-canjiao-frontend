import type { GetServerSidePropsContext } from 'next';
import Entry, { getServerSideProps as entryProps } from '../legacy-entry';

export default Entry;

export function getServerSideProps(context: GetServerSidePropsContext) {
  return entryProps(context);
}
