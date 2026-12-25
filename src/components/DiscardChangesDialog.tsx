import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from './ConfirmDialog'

export function DiscardChangesDialog(props: {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog
      {...props}
      danger
      title={t('ruleBuilder.unsaved_title')}
      message={t('ruleBuilder.unsaved_message')}
      confirmLabel={t('ruleBuilder.discard_changes')}
    />
  )
}
