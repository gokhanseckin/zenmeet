import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'

type OnboardingProps = {
  searchParams?: Promise<{ step?: string }>
}

export default async function Onboarding(_props?: OnboardingProps) {
  void _props

  const user = await getUser()
  if (!user) redirect('/auth/sign-in?next=%2Fdashboard%3Fcreate%3Dclassroom')
  redirect('/dashboard?create=classroom')
}
