import type { GetServerSidePropsContext } from 'next';

export function getServerSideProps(_context: GetServerSidePropsContext) {
  return { redirect: { destination: '/local-teaching', permanent: false } };
}

export default function ClassroomEntry() {
  return null;
}
