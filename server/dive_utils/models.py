from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple, Union

from bson.objectid import ObjectId
from pydantic import BaseModel, Field, validator
from typing_extensions import Literal

from dive_utils import constants


class PydanticObjectId(str):
    """https://stackoverflow.com/a/69431643"""

    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        return ObjectId(v)


class GeoJSONGeometry(BaseModel):
    type: str
    # support point, line, or polygon,
    coordinates: Union[List[float], List[List[float]], List[List[List[float]]]]


class GeoJSONFeature(BaseModel):
    type: str
    geometry: GeoJSONGeometry
    properties: Dict[str, Union[bool, float, str]]


class GeoJSONFeatureCollection(BaseModel):
    type: str
    features: List[GeoJSONFeature]


class Feature(BaseModel):
    """Feature represents a single detection in a track."""

    frame: int
    flick: Optional[int]
    bounds: List[int]
    attributes: Optional[Dict[str, Any]] = {}
    geometry: Optional[GeoJSONFeatureCollection] = None
    head: Optional[Tuple[float, float]] = None
    tail: Optional[Tuple[float, float]] = None
    fishLength: Optional[float] = None
    hasMask: Optional[bool] = None
    interpolate: Optional[bool] = None
    keyframe: Optional[bool] = None


class BaseAnnotation(BaseModel):
    begin: Optional[int]
    end: Optional[int]
    id: int
    confidencePairs: List[Tuple[str, float]] = Field(default_factory=lambda: [])
    attributes: Dict[str, Any] = Field(default_factory=lambda: {})
    meta: Optional[Dict[str, Any]]

    def exceeds_thresholds(self, thresholds: Dict[str, float]) -> bool:
        defaultThresh = thresholds.get('default', 0)
        return any(
            [
                confidence >= thresholds.get(field, defaultThresh)
                for field, confidence in self.confidencePairs
            ]
        )

    def __hash__(self):
        return self.id


class Track(BaseAnnotation):
    begin: int
    end: int
    features: List[Feature] = Field(default_factory=lambda: [])

    @validator('features')
    @classmethod
    def validateFeatures(cls, v: List[Feature], values: dict):
        if len(v) > 0:
            trackId = values.get('id')
            begin = values.get('begin')
            end = values.get('end')
            if v[0].frame != begin:
                raise ValueError(
                    f'trackId={trackId} begin={begin} does not match features[0]={v[0].frame}'
                )
            if v[-1].frame != end:
                raise ValueError(
                    f'trackId={trackId} end={end} does not match features[-1]={v[-1].frame}'
                )
        return v


class GroupMember(BaseModel):
    ranges: List[List[int]]


class Group(BaseAnnotation):
    # Mongo keys must be strings, but the members key is an int.
    # The client is responsible for converting it.
    members: Dict[str, GroupMember]


class TrackItemSchema(Track):
    dataset: PydanticObjectId
    rev_created: int = 0
    rev_deleted: Optional[int]


class GroupItemSchema(Group):
    dataset: PydanticObjectId
    rev_created: int = 0
    rev_deleted: Optional[int]


class RevisionLog(BaseModel):
    dataset: PydanticObjectId
    author_id: PydanticObjectId
    author_name: str
    revision: int
    additions: int = 0
    deletions: int = 0
    created: datetime = Field(default_factory=datetime.utcnow)
    description: Optional[str]


class ButtonShortcut(BaseModel):
    buttonText: str
    buttonToolTip: Optional[str]
    iconAppend: Optional[str]
    iconPrepend: Optional[str]
    buttonColor: Optional[str]
    displayValue: Optional[bool]  # deprecated: use AttributeCustomUI.displayValue


class AttributeCustomUIStickyIndicator(BaseModel):
    bold: Optional[bool]
    italic: Optional[bool]
    underline: Optional[bool]
    highlightColor: Optional[str]
    fontSizeScale: Optional[float]
    opacity: Optional[float]


class AttributeCustomUI(BaseModel):
    enabled: Optional[bool]
    showWithoutButtons: Optional[bool]
    displayValue: Optional[bool]
    stickyValue: Optional[bool]
    stickyValueIndicator: Optional[AttributeCustomUIStickyIndicator]
    valuePosition: Optional[Literal['below', 'above', 'header']]
    longValueMode: Optional[Literal['truncate', 'expand', 'scroll']]
    emptyValueLabel: Optional[str]
    headerValueSeparator: Optional[Literal[':', '-']]
    headerValueOffset: Optional[float]
    valuePrepend: Optional[str]
    valueAppend: Optional[str]
    showHeader: Optional[bool]
    valueFontSizeScale: Optional[float]
    valueAlign: Optional[Literal['left', 'center', 'right']]
    valueColor: Optional[str]
    showDescription: Optional[bool]


class ShortcutAttributeOptions(BaseModel):
    key: Optional[str]  # keyboard key
    modifiers: Optional[List[str]]
    value: Union[str, float, bool]
    description: Optional[str]
    segment: Optional[bool]
    segmentEditable: Optional[bool]
    segmentSize: Optional[float]
    segmentSizeType: Optional[Literal['frames', 'seconds', 'percent']]
    type: Literal['set', 'dialog', 'remove']
    button: Optional[ButtonShortcut]


class NumericAttributeOptions(BaseModel):
    type: Literal['combo', 'slider']
    range: Optional[List[float]]
    steps: Optional[float]


class StringAttributeOptions(BaseModel):
    type: Literal['locked', 'freeform']


class RenderingDisplayDimension(BaseModel):
    type: Literal['px', '%', 'auto']
    val: float


class RenderingAttributes(BaseModel):
    typeFilter: List[str]
    selected: Optional[bool]
    displayName: str
    displayColor: str
    displayTextSize: float
    valueColor: str
    valueTextSize: str
    order: int
    location: Literal['inside', 'outside']
    corner: Optional[Literal['SW', 'SE', 'NW']]
    box: bool
    boxColor: str
    boxThickness: float
    boxBackground: Optional[str]
    boxOpacity: Optional[float]
    sticky: Optional[bool]
    layout: Literal['vertical', 'horizontal']
    displayWidth: RenderingDisplayDimension
    displayHeight: RenderingDisplayDimension


class DisplayTrackFilterSettings(BaseModel):
    display: Literal['static', 'selected', 'pinned']
    trackFilter: List[str]
    pinnedTrackId: Optional[int] = None
    displayFrameIndicators: Optional[bool]
    displayTooltip: Optional[bool]
    renderMode: Optional[Literal['classic', 'segments', 'discrete']]
    highlightSegments: Optional[bool]
    editSegments: Optional[bool]
    minSegmentSize: Optional[int]


class MetadataLinkNumberConditions(BaseModel):
    mode: Literal['min', 'max', 'greater_than', 'less_than']
    threshold: Optional[float] = None


class MetadataLinkStringConditions(BaseModel):
    mode: Literal['contains'] = Field(default='contains')
    substring: str


class MetadataLinkSettings(BaseModel):
    key: str
    updateValue: bool
    useConditionals: Optional[bool] = None
    numberConditions: Optional[MetadataLinkNumberConditions] = None
    stringConditions: Optional[MetadataLinkStringConditions] = None
    useDynamicKeyFromAttribute: Optional[bool] = None
    dynamicKeyAttributeKey: Optional[str] = None


class Attribute(BaseModel):
    belongs: Literal['track', 'detection']
    datatype: Literal['text', 'number', 'boolean']
    values: Optional[List[str]]
    lockedValues: Optional[bool]
    staticColor: Optional[bool]
    noneColor: Optional[Union[bool, str]]
    valueColors: Optional[Dict[str, str]]
    name: str
    description: Optional[str]
    key: str
    color: Optional[str]
    user: Optional[bool]
    editor: Optional[Union[NumericAttributeOptions, StringAttributeOptions]]
    shortcuts: Optional[List[ShortcutAttributeOptions]]
    render: Optional[RenderingAttributes]
    colorKey: Optional[bool]
    colorKeySettings: Optional[DisplayTrackFilterSettings]
    valueOrder: Optional[Dict[str, int]]
    displayText: Optional[str]
    metadataLink: Optional[MetadataLinkSettings]
    customUI: Optional[AttributeCustomUI]


class AttributeNumberFilter(BaseModel):
    type: Literal['range', 'top']
    comp: Literal['>', '<', '>=', '<=']
    value: float
    active: bool
    range: List[float]
    appliedTo: List[str]


class AttributeKeyFilter(BaseModel):
    appliedTo: List[str]
    active: bool
    value: bool
    type: Literal['key']


class AttributeBoolFilter(BaseModel):
    value: bool
    type: Literal['is', 'not']
    appliedTo: List[str]
    active: bool


class AttributeStringFilter(BaseModel):
    comp: Literal['=', '!=', 'contains', 'starts']
    value: List[str]
    appliedTo: List[str]
    active: bool


class AttributeFilter(BaseModel):
    belongsTo: Literal['track', 'detection']
    dataType: Literal['text', 'number', 'boolean', 'key']
    filterData: Union[
        AttributeKeyFilter, AttributeStringFilter, AttributeBoolFilter, AttributeNumberFilter
    ]


class TimeLineGraphSettings(BaseModel):
    type: Literal['Linear', 'Step', 'StepAfter', 'StepBefore', 'Natural']
    area: bool
    areaOpacity: float
    areaColor: str
    max: bool
    lineOpacity: float


class TimeLineGraph(BaseModel):
    enabled: bool
    name: str
    filter: AttributeKeyFilter
    default: Optional[bool]
    yRange: Optional[List[float]]
    ticks: Optional[float]
    displaySettings: Optional[DisplayTrackFilterSettings]
    settings: Optional[Dict[str, TimeLineGraphSettings]]


class SwimlaneGraphSettings(BaseModel):
    displayName: bool


class SwimlaneGraph(BaseModel):
    enabled: bool
    name: str
    filter: AttributeKeyFilter
    displaySettings: Optional[DisplayTrackFilterSettings]
    default: Optional[bool]
    settings: Optional[Dict[str, SwimlaneGraphSettings]]


class CustomStyle(BaseModel):
    color: Optional[str]
    strokeWidth: Optional[float]
    opacity: Optional[float]
    fill: Optional[bool]
    showLabel: Optional[bool]
    showConfidence: Optional[bool]


class ConfigurationSettings(BaseModel):
    addTypes: Optional[bool]
    editTypes: Optional[bool]
    addTracks: Optional[bool]
    editTracks: Optional[bool]
    addTrackAttributes: Optional[bool]
    editTrackAttributes: Optional[bool]
    addDetectionAttributes: Optional[bool]
    editDetectionAttributes: Optional[bool]


class GeneralSettings(BaseModel):
    configurationMerge: Optional[Literal['merge up', 'merge down', 'disabled']]
    baseConfiguration: Optional[str]  # the folderId to use as the current write to configuration
    disableConfigurationEditing: Optional[bool]
    configurationSettings: Optional[ConfigurationSettings]
    frameSkipAmount: Optional[int]


class UITopBar(BaseModel):
    UIData: Optional[bool]
    UIJobs: Optional[bool]
    UINextPrev: Optional[bool]
    UISlicerCLI: Optional[bool]
    UIToolBox: Optional[bool]
    UIImport: Optional[bool]
    UIExport: Optional[bool]
    UIClone: Optional[bool]
    UIConfiguration: Optional[bool]
    UIKeyboardShortcuts: Optional[bool]
    UISave: Optional[bool]


class UIToolBar(BaseModel):
    UIEditingInfo: Optional[bool]
    UIEditingTypes: Optional[List[bool]]  # Rectangle, Polygon, Line by default
    UIVisibility: Optional[List[bool]]  # Rectnagle, Polygon, Line by default
    UITrackTrails: Optional[bool]


class UISideBar(BaseModel):
    UITrackTypes: Optional[bool]
    UIConfidenceThreshold: Optional[bool]
    UITrackList: Optional[bool]
    UITrackDetails: Optional[bool]
    UIAttributeSettings: Optional[bool]
    UIAttributeAdding: Optional[bool]


class UIContextBar(BaseModel):
    UIContextBarDefaultNotOpen: Optional[bool]
    UIContextBarNotStatic: Optional[bool]
    UIThresholdControls: Optional[bool]
    UIImageEnhancements: Optional[bool]
    UIGroupManager: Optional[bool]
    UIAttributeDetails: Optional[bool]
    UIRevisionHistory: Optional[bool]
    UIDatasetInfo: Optional[bool]
    UIAttributeUserReview: Optional[bool]


class UITrackDetails(BaseModel):
    UITrackBrowser: Optional[bool]
    UITrackMerge: Optional[bool]
    UIConfidencePairs: Optional[bool]
    UITrackAttributes: Optional[bool]
    UIDetectionAttributes: Optional[bool]


class UIControls(BaseModel):
    UITimelineSelection: Optional[bool]
    UIPlaybackControls: Optional[bool]
    UIFrameSkipControls: Optional[bool]
    UIAudioControls: Optional[bool]
    UISpeedControls: Optional[bool]
    UITimeDisplay: Optional[bool]
    UIFrameDisplay: Optional[bool]
    UIImageNameDisplay: Optional[bool]
    UILockCamera: Optional[bool]
    UIResetCamera: Optional[bool]


class UITimeline(BaseModel):
    UIDetections: Optional[bool]
    UIEvents: Optional[bool]
    UILegendControls: Optional[bool]
    UILegendForceOpen: Optional[bool]
    UILegendHideToggle: Optional[bool]
    UILegendKeyMinWidth: Optional[int]
    UILegendKeyMaxWidth: Optional[int]


class UIInteractions(BaseModel):
    UISelection: Optional[bool]
    UIEditing: Optional[bool]


class UISettings(BaseModel):
    UITopBar: Optional[Union[bool, UITopBar]]
    UIToolBar: Optional[Union[bool, UIToolBar]]
    UISideBar: Optional[Union[bool, UISideBar]]
    UIContextBar: Optional[Union[bool, UIContextBar]]
    UITrackDetails: Optional[Union[bool, UITrackDetails]]
    UIControls: Optional[Union[bool, UIControls]]
    UITimeline: Optional[Union[bool, UITimeline]]
    UIInteractions: Optional[Union[bool, UIInteractions]]


class AttributeMatch(BaseModel):
    op: Optional[Literal['=', '!=', '>', '<', '>=', '<=', 'range', 'in']]
    val: Any


class AttributeSelectAction(BaseModel):
    track: Optional[Dict[str, AttributeMatch]]
    detection: Optional[Dict[str, AttributeMatch]]


class TrackSelectAction(BaseModel):
    typeFilter: Optional[List[str]]
    startTrack: Optional[int]
    startFrame: Optional[int]
    Nth: Optional[int]
    attributes: Optional[AttributeSelectAction]
    type: Optional[Literal['TrackSelection']]
    direction: Optional[Literal['next', 'previous']]


class GoToFrameAction(BaseModel):
    track: Optional[TrackSelectAction]
    frame: Optional[int]
    type: Literal['GoToFrame']


class CreateTrackAction(BaseModel):
    trackType: Optional[str]
    geometryType: Literal['Point', 'rectangle', 'Polygon', 'LineString', 'Time', 'Mask']
    editableType: bool
    editableTitle: Optional[str]
    editableText: Optional[str]
    editableTypeList: Optional[List[str]]
    selectTrackAfter: Union[bool, Literal['newTrack', 'previousTrack', 'none']]
    type: Literal['CreateTrackAction']


class CreateFullFrameTrackAction(BaseModel):
    trackType: Optional[str]
    geometryType: Literal['rectangle', 'Time']
    useExisting: bool
    selectTrackAfter: bool
    type: Literal['CreateFullFrameTrackAction']


class DIVEMetadataAction(BaseModel):
    type: Literal['Metadata']
    key: str
    value: Optional[Union[str, int, float, bool]]
    actionType: Literal['set', 'remove', 'dialog']
    dataType: Literal['string', 'number', 'boolean']
    visibility: Optional[Literal['always', 'connected']]


class DIVEActions(BaseModel):
    action: Union[
        GoToFrameAction,
        TrackSelectAction,
        CreateTrackAction,
        CreateFullFrameTrackAction,
        DIVEMetadataAction,
    ]


class ShortCut(BaseModel):
    key: str
    modifiers: Optional[List[str]]


class DIVEShortcut(BaseModel):
    shortcut: ShortCut
    description: str
    actions: List[DIVEActions]
    button: Optional[ButtonShortcut]


class DIVEUIAction(BaseModel):
    shortcut: Optional[DIVEShortcut]
    description: Optional[str]
    applyConfig: Optional[bool]
    actions: List[DIVEActions]


class FilterTimeline(BaseModel):
    name: str
    enabled: bool
    typeFilter: Optional[List[str]]
    frameRange: Optional[List[int]]
    attributes: Optional[AttributeSelectAction]
    confidenceFilter: Optional[float]
    type: Optional[Literal['swimlane', 'detection']]


class TimelineDisplay(BaseModel):
    maxHeight: float
    order: int
    name: str
    dismissable: bool
    type: Literal['event', 'detections', 'filter', 'swimlane', 'graph']


class TimelineConfiguration(BaseModel):
    name: Optional[str] = None
    maxHeight: float
    timelines: List[TimelineDisplay]


class CustomUITrackListActions(BaseModel):
    select: Optional[bool]
    edit: Optional[bool]
    delete: Optional[bool]


class CustomUITrackListDisplay(BaseModel):
    showType: Optional[bool]
    showFrameRange: Optional[bool]
    showTrackId: Optional[bool]


class CustomUITrackListSettings(BaseModel):
    enabled: Optional[bool]
    title: Optional[str]
    defaultExpanded: Optional[bool]
    position: Optional[Literal['above', 'below']]
    typeFilter: Optional[List[str]]
    filterCurrentFrame: Optional[bool]
    maxHeight: Optional[int]
    actions: Optional[CustomUITrackListActions]
    display: Optional[CustomUITrackListDisplay]
    showEditingStatus: Optional[bool]
    editingStatusTitle: Optional[str]
    returnToTrackId: Optional[int]


class CustomUISettings(BaseModel):
    title: Optional[str]
    information: Optional[List[str]]
    width: Optional[int]
    # Attribute keys (`{belongs}_{name}`) controlling Custom UI attribute button group order
    attributeButtonOrder: Optional[List[str]]
    trackList: Optional[CustomUITrackListSettings]


class VisualMask(BaseModel):
    id: int
    name: str
    enabled: Optional[bool]
    useRelativePositioning: Optional[bool]
    type: Literal['rectangle']
    frames: List[Feature] = Field(default_factory=list)
    style: Optional[CustomStyle]


class LaunchConfig(BaseModel):
    id: str
    label: str
    tooltip: Optional[str]
    color: Optional[str]
    configurationFolderId: str
    order: Optional[int]


class DIVEConfiguration(BaseModel):
    general: Optional[GeneralSettings]
    UISettings: Optional[UISettings]
    actions: Optional[List[DIVEActions]]
    shortcuts: Optional[List[DIVEShortcut]]
    filterTimelines: Optional[List[FilterTimeline]]
    timelineConfigs: Optional[List[TimelineConfiguration]]
    customUI: Optional[CustomUISettings]
    visualMasks: Optional[Dict[str, List[VisualMask]]]
    launchConfigs: Optional[List[LaunchConfig]]

    @validator('timelineConfigs', pre=True)
    @classmethod
    def convert_timeline_configs_to_list(cls, v):
        """
        Convert single TimelineConfiguration object to list for backward
        compatibility.
        """
        if v is None:
            return None
        if isinstance(v, list):
            return v
        # If it's a dict or TimelineConfiguration object, wrap it in a list
        return [v]


class DIVEStyling(BaseModel):
    customTypeStyling: Optional[Dict[str, CustomStyle]]
    customGroupStyling: Optional[Dict[str, CustomStyle]]
    confidenceFilters: Optional[Dict[str, float]]


class MetadataMutable(BaseModel):
    version = (
        constants.JsonMetaCurrentVersion
    )  # maintain compatibility with desktop for the subset of fields that overlap.
    customTypeStyling: Optional[Dict[str, CustomStyle]]
    customGroupStyling: Optional[Dict[str, CustomStyle]]
    confidenceFilters: Optional[Dict[str, float]]
    attributes: Optional[Dict[str, Attribute]]
    timelines: Optional[Dict[str, TimeLineGraph]]
    swimlanes: Optional[Dict[str, SwimlaneGraph]]
    filters: Optional[Dict[str, AttributeFilter]]
    configuration: Optional[DIVEConfiguration]

    @staticmethod
    def is_dive_configuration(value: dict):
        """
        Check if value is a configuration file if at lease one of the config options is populated
        """
        keys = list(MetadataMutable.schema()['properties'].keys())

        # Remove version: its appearance is not enough to indicate that
        # the value is actually a configuration object.
        keys.remove("version")

        return any([value.get(key, False) for key in keys])


class GirderMetadataStatic(MetadataMutable):
    # Required
    id: str
    name: str
    createdAt: str
    type: str
    # Casting order matters, float first, then fall back to int
    fps: Union[float, int]
    annotate: bool

    # Optional
    # Casting order matters, float first, then fall back to int
    originalFps: Optional[Union[float, int]]
    ffprobe_info: Optional[Dict[str, Any]]
    foreign_media_id: Optional[str]


class MediaResource(BaseModel):
    url: str
    id: str
    filename: str
    metadata: Optional[dict]
    fileId: Optional[str | None]


class DatasetTaskDefaults(BaseModel):
    imageData: List[MediaResource]
    video: Optional[MediaResource]
    sourceVideo: Optional[MediaResource]
    overlays: Optional[List[MediaResource]]
    folderName: str


class DatasetSourceMedia(BaseModel):
    imageData: List[MediaResource]
    video: Optional[MediaResource]
    sourceVideo: Optional[MediaResource]
    overlays: Optional[List[MediaResource]]
    masks: Optional[List[MediaResource]]


class PrivateQueueEnabledResponse(BaseModel):
    enabled: bool
    token: Optional[dict]


class CocoMetadata(BaseModel):
    categories: Dict[int, dict]
    keypoint_categories: Dict[int, dict]
    images: Dict[int, dict]
    videos: Dict[int, dict]


class BrandData(BaseModel):
    vuetify: Optional[dict]
    favicon: Optional[str]
    logo: Optional[str]
    name: Optional[str]
    loginMessage: Optional[str]
    alertMessage: Optional[str]
    trainingMessage: Optional[str]

    class Config:
        extra = 'forbid'


class SAM2Models(BaseModel):
    config: str
    checkpoint: str


class SAM2Config(BaseModel):
    celeryQueue: str
    models: Dict[str, SAM2Models]


class SAM2ClientConfig(BaseModel):
    models: List[str]  # Models that are loaded
    queues: List[str]  # celery | dive_gpu - first is default


class AnnotatorFeatures(BaseModel):
    sam2MaskTracking: Optional[bool]


class EnabledFeatures(BaseModel):
    annotator: AnnotatorFeatures


class AssetstoreImportSettings(BaseModel):
    preventTranscoding: Optional[bool] = False


class DownloadRestrictionSettings(BaseModel):
    """Global admin settings controlling dataset download/export options."""

    preventAllDownloads: Optional[bool] = False
    # Default True: media (and media-containing zips) cannot be downloaded unless enabled
    preventMediaDownloads: Optional[bool] = True
    preventTrackDownloads: Optional[bool] = False
    preventConfigDownloads: Optional[bool] = False


class DIVESystemConfig(BaseModel):
    SAM2Config: Optional[SAM2ClientConfig]
    EnabledFeatures: Optional[EnabledFeatures]
    AssetstoreImportSettings: Optional[AssetstoreImportSettings]
    DownloadRestrictionSettings: Optional[DownloadRestrictionSettings]


# interpolate all features [a, b)
def interpolate(a: Feature, b: Feature) -> List[Feature]:
    if a.interpolate is False:
        raise ValueError('Cannot interpolate feature without interpolate enabled')
    if b.frame <= a.frame:
        raise ValueError('b.frame must be larger than a.frame')
    feature_list = [a]
    frame_range = b.frame - a.frame
    for frame in range(1, frame_range):
        delta = frame / frame_range
        inverse_delta = 1 - delta
        bounds: List[float] = [
            round((abox * inverse_delta) + (bbox * delta))
            for (abox, bbox) in zip(a.bounds, b.bounds)
        ]
        feature_list.append(Feature(frame=a.frame + frame, bounds=bounds, keyframe=False))
    return feature_list
