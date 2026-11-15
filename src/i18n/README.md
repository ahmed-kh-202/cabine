# i18n Migration Guide for RepairTN BackOffice

## Status
- **Phase 1 Complete**: `RepairsTab.tsx` and `KanbanBoard.tsx` migrated to `useTranslation()` / `t()`.
- Common dictionary keys: `status.*`, `payment.*`, `common.*`.
- Dictionaries: `src/i18n/ar.json` & `src/i18n/fr.json`.

## Next Steps for Incremental Migration
1. **DashboardTab.tsx**: Replace issue names & KPI labels with `t('dashboard.*')`.
2. **InventoryTab.tsx**: Replace category & stock status filters with `t('inventory.*')`.
3. **TechniciansTab.tsx**: Move specialty labels and form strings to `t('technicians.*')`.
4. **CustomersTab.tsx**: Move search and export labels to `t('customers.*')`.
5. **SettingsTab.tsx**: Move general store configuration labels to `t('settings.*')`.

All new strings should be added in both `ar.json` and `fr.json`.
