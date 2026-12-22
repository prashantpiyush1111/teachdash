import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useOutletContext } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { cabinetPath } from '../auth/guards'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { FrameBanner } from '../ui/AppFrame'
import { Page, PageIntro } from '../ui/Page'
import { cabinetTitle } from '../ui/Rail'
import { Section } from '../ui/Section'
import { Text } from '../ui/Text'
import { TitleBar } from '../ui/TitleBar'

export function ProfilePage() {
  const { t } = useTranslation()
  const { state } = useAuth()
  const wide = useOutletContext<boolean>()
  const navigate = useNavigate()
  const intro = useRef<HTMLDivElement>(null)
  // Which form is sending a request; the other form's button waits (R3-S11).
  const [sending, setSending] = useState<'profile' | 'password'>()
  // A user replaced in place remounts the forms and may take the focused control with
  // them, so the h1 gets focus.
  const heading = useRef<HTMLHeadingElement>(null)
  const userId = state.status === 'user' ? state.user.id : undefined
  const shownUserId = useRef(userId)
  useEffect(() => {
    if (userId === undefined || shownUserId.current === userId) return
    if (shownUserId.current !== undefined) heading.current?.focus()
    shownUserId.current = userId
  }, [userId])
  if (state.status !== 'user') {
    return null
  }
  const { user } = state
  return (
    <Page>
      <TitleBar
        title={t('profile.title')}
        reading
        titleRef={heading}
        back={
          wide
            ? undefined
            : {
                label: t(cabinetTitle[user.role]),
                onClick: () => void navigate(cabinetPath[user.role]),
                avoidBelow: intro,
              }
        }
      />
      <PageIntro ref={intro}>
        <FrameBanner />
        <Text wrap>{t('profile.email', { email: user.email })}</Text>
      </PageIntro>
      <Section title={t('profile.profileHeading')}>
        {/* Keyed: a role check can replace the user while the page stays open. */}
        <ProfileForm
          key={user.id}
          user={user}
          disabled={sending === 'password'}
          onSendingChange={(value) => setSending(value ? 'profile' : undefined)}
        />
      </Section>
      <Section title={t('profile.passwordHeading')}>
        <PasswordForm
          key={user.id}
          disabled={sending === 'profile'}
          onSendingChange={(value) =>
            setSending(value ? 'password' : undefined)
          }
        />
      </Section>
    </Page>
  )
}
