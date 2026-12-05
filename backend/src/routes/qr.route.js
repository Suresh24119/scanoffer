import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as createQr from '../components/qr/createQr.js';
import * as listQr from '../components/qr/listQr.js';
import * as getQr from '../components/qr/getQr.js';
import * as getQrTypes from '../components/qr/getQrTypes.js';
import * as getQrTemplates from '../components/qr/getQrTemplates.js';
import * as updateQrStatus from '../components/qr/updateQrStatus.js';
import * as qrContent from '../components/qr/qrContentController.js';
import * as updateQrDesign from '../components/qr/updateQrDesign.js';
import * as getQrHistory from '../components/qr/getQrHistory.js';
import * as qrLinks from '../components/qr/qrLinksController.js';
import * as qrFiles from '../components/qr/qrFilesController.js';
import * as whatsapp from '../components/qr/whatsappController.js';
import * as designStudio from '../components/qr/designStudioController.js';
import * as qrManage from '../components/qr/qrManagementController.js';

const router = express.Router();

router.route('/types').get(getQrTypes.controller);
router.route('/link-types').get(qrLinks.getLinkTypes);
router.route('/whatsapp/templates').get(whatsapp.getTemplates);
router.route('/whatsapp/validate').post(whatsapp.validateNumber);
router.route('/templates').get(getQrTemplates.controller);
router.route('/design-options').get(designStudio.getDesignOptions);
router.route('/design/validate').post(requireAuth, withDatabase(designStudio.validateDesign));
router.route('/create').post(requireAuth, withDatabase(createQr.controller));
router.route('/').get(requireAuth, withDatabase(listQr.controller));
router
  .route('/:id')
  .get(requireAuth, withDatabase(getQr.controller))
  .patch(requireAuth, withDatabase(qrManage.renameQr))
  .delete(requireAuth, withDatabase(qrManage.archiveQr));
router.route('/:id/restore').post(requireAuth, withDatabase(qrManage.restoreArchivedQr));
router.route('/:id/duplicate').post(requireAuth, withDatabase(qrManage.duplicateQr));
router.route('/:id/analytics').get(requireAuth, withDatabase(qrManage.getQrAnalytics));
router.route('/:id/content').get(requireAuth, withDatabase(qrContent.getCurrentContent)).patch(requireAuth, withDatabase(qrContent.publishContent));
router.route('/:id/validate').post(requireAuth, withDatabase(qrContent.validateForScan));
router.route('/:id/drafts').get(requireAuth, withDatabase(qrContent.listDrafts)).post(requireAuth, withDatabase(qrContent.saveDraft));
router.route('/:id/drafts/:draftId').patch(requireAuth, withDatabase(qrContent.updateDraft)).delete(requireAuth, withDatabase(qrContent.deleteDraft));
router.route('/:id/drafts/:draftId/publish').post(requireAuth, withDatabase(qrContent.publishDraft));
router.route('/:id/schedules').get(requireAuth, withDatabase(qrContent.listSchedules)).post(requireAuth, withDatabase(qrContent.createSchedule));
router.route('/:id/schedules/:scheduleId').delete(requireAuth, withDatabase(qrContent.cancelSchedule));
router.route('/:id/status').patch(requireAuth, withDatabase(updateQrStatus.controller));
router.route('/:id/design').get(requireAuth, withDatabase(designStudio.getQrDesign)).patch(requireAuth, withDatabase(updateQrDesign.controller));
router.route('/:id/download').get(requireAuth, withDatabase(designStudio.downloadQrMetadata));
router.route('/:id/generation-status').get(requireAuth, withDatabase(designStudio.getGenerationStatus));
router.route('/:id/regenerate').post(requireAuth, withDatabase(designStudio.regenerateQr));
router.route('/:id/theme').patch(requireAuth, withDatabase(qrLinks.updateQrLandingTheme));
router.route('/:id/history').get(requireAuth, withDatabase(getQrHistory.controller));
router.route('/:id/history/compare').get(requireAuth, withDatabase(getQrHistory.compareHistoryVersions));
router.route('/:id/history/export').get(requireAuth, withDatabase(getQrHistory.exportHistory));
router.route('/:id/history/:version').get(requireAuth, withDatabase(getQrHistory.getHistoryVersionDetails));
router.route('/:id/history/:version/validate').post(requireAuth, withDatabase(qrContent.validateHistoryRestore));
router.route('/:id/history/:version/draft').post(requireAuth, withDatabase(qrContent.createDraftFromHistory));
router.route('/:id/history/:version/restore').post(requireAuth, withDatabase(qrContent.restoreHistoryVersion));
router.route('/:id/activity').get(requireAuth, withDatabase(getQrHistory.getQrActivity));
router.route('/:id/links').get(requireAuth, withDatabase(qrLinks.listQrLinks)).post(requireAuth, withDatabase(qrLinks.addQrLink));
router.route('/:id/links/reorder').patch(requireAuth, withDatabase(qrLinks.reorderQrLinks));
router.route('/:id/links/analytics').get(requireAuth, withDatabase(qrLinks.getQrLinkAnalytics));
router.route('/:id/links/:linkId').patch(requireAuth, withDatabase(qrLinks.updateQrLink)).delete(requireAuth, withDatabase(qrLinks.deleteQrLink));
router.route('/:id/links/:linkId/status').patch(requireAuth, withDatabase(qrLinks.toggleQrLinkStatus));
router.route('/:id/files').get(requireAuth, withDatabase(qrFiles.listQrFiles)).post(requireAuth, withDatabase(qrFiles.attachQrFile));
router.route('/:id/files/reorder').patch(requireAuth, withDatabase(qrFiles.reorderQrFiles));
router.route('/:id/files/:fileId/replace').put(requireAuth, withDatabase(qrFiles.replaceQrFile));
router.route('/:id/files/:fileId').delete(requireAuth, withDatabase(qrFiles.deleteQrFile));
router.route('/:id/whatsapp/analytics').get(requireAuth, withDatabase(whatsapp.getWhatsAppAnalytics));

export default router;
