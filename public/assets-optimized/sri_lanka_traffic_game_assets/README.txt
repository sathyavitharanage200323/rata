SRI LANKA TRAFFIC 2D GAME ASSET PACK
=====================================

Source
------
Assets are extracted from the supplied 2D traffic scene image.

Folders
-------
backgrounds/
  full_traffic_scene.png — complete scene, useful as a background/reference.

vehicles/
  tuk_tuk_with_couple.png
  bus_kandy.png
  bus_colombo.png
  car_white_left.png
  car_dark_left.png
  car_silver_right.png
  car_grey_ahead.png
  motorcycle_with_rider.png

environment/
  sri_lanka_flag_and_awning.png
  left_sidewalk_and_pedestrians.png

Important limitations
---------------------
The supplied image is a single flattened illustration, not a layered source
file. The PNGs above are approximate cutouts made from rectangular regions
using automatic foreground segmentation. Some edges may contain leftover
road/background pixels, and a few details may be clipped or imperfect.
The road, lane markings, and traffic shadows are best used from the full
background image. These are starter assets, not fully production-ready sprites.

Suggested game use
------------------
- Use full_traffic_scene.png as a visual reference or static background.
- Use the vehicle PNGs as prototypes for moving traffic objects.
- Refine cutout edges and redraw wheels/lights separately before polished
  animation. Set sprite pivots in Unity or Godot before moving/rotating them.
