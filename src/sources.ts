export const urls = {
  subway: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l',
  upcoming: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene_upcoming.json',
  outages: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json',
  inventory:
    'https://data.ny.gov/Transportation/MTA-Subway-Elevator-and-Escalator-Asset-Inventory/94fv-bak7',
  records: 'https://data.ny.gov/resource/94fv-bak7.json',
  history: 'https://docs.transitlab.nyc/datasets/elevator-outages/',
  archive: 'https://docs.transitlab.nyc/datasets/elevator-equipment/',
  terms: 'https://www.mta.info/developers/terms-and-conditions',
  mta: 'https://www.mta.info/elevator-escalator-status',
  license: 'https://creativecommons.org/licenses/by/4.0/',
}
export const assetLink = (asset: string) => urls.records + '?equipment_code=' + encodeURIComponent(asset)
