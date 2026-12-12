import {
  createIncident,
  deleteIncident,
  findIncident,
  incidentSummary,
  listIncidents,
  updateIncident,
} from './incidents.service.js';

export async function list(req, res) {
  const { items, meta } = await listIncidents(req.project, req.valid.query);
  res.json({ data: items, meta });
}

export async function create(req, res) {
  res.status(201).json({ data: await createIncident(req.project, req.valid.body) });
}

export async function show(req, res) {
  res.json({ data: await findIncident(req.project, req.valid.params.incidentId) });
}

export async function update(req, res) {
  const incident = await findIncident(req.project, req.valid.params.incidentId);
  res.json({ data: await updateIncident(req.project, incident, req.valid.body) });
}

export async function remove(req, res) {
  const incident = await findIncident(req.project, req.valid.params.incidentId);
  await deleteIncident(incident);
  res.status(204).end();
}

export async function summary(req, res) {
  res.json({ data: await incidentSummary(req.project) });
}
