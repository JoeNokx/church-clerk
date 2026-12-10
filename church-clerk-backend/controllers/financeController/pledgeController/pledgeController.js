import Pledge from "../../../models/financeModel/pledgeModel/pledgeModel.js"
import PledgePayment from "../../../models/financeModel/pledgeModel/pledgePaymentModel.js";
import ChurchProject from "../../../models/financeModel/projectModel/churchProjectModel.js";
import Program from "../../../models/programModel/programModel.js";

import { validatePhoneNumber } from "../../../utils/validatePhoneNumber.js";
import { escapeRegex } from "../../../utils/csvParser.js";

// A deadline counts as missed only once the deadline day itself has fully passed.
const isPastDeadline = (deadline) => {
  if (!deadline) return false;
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return false;
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
};

// Status is always derived from payments — never set by users.
const derivePledgeStatus = (totalPaid, amount, deadline) => {
  const paid = Number(totalPaid || 0);
  const target = Number(amount || 0);
  if (target > 0 && paid >= target) return "Completed";
  if (isPastDeadline(deadline)) return "Overdue";
  if (paid <= 0) return "Not Started";
  return "In Progress";
};


const createPledge = async (req, res) => {
    
    try {
            const {
                name,
                phoneNumber,
                serviceType,
                amount,
                pledgeDate,
                deadline,
                note,
                churchProject,
                event
                } = req.body;

                  // Pledges always belong to a program or a fundraising
                  // project — there is no general pledge type, since pledge
                  // income is reported under its destination module.
                  if (!churchProject && !event) {
                    return res.status(400).json({ message: "Pledges must be linked to a program or a fundraising project." });
                  }
                  if (churchProject && event) {
                    return res.status(400).json({ message: "Link a pledge to either a program or a fundraising project — not both." });
                  }

                  if (churchProject) {
                    const fundraiser = await ChurchProject.findOne({
                      _id: churchProject,
                      church: req.activeChurch._id
                    });
                    if (!fundraiser) {
                      return res.status(404).json({ message: "Fundraiser not found" });
                    }
                  }

                  if (event) {
                    const program = await Program.findOne({
                      _id: event,
                      church: req.activeChurch._id
                    });
                    if (!program) {
                      return res.status(404).json({ message: "Program not found" });
                    }
                  }


                  if (!name || !phoneNumber || !amount || !pledgeDate) {
                    return res.status(400).json({ message: "name, phoneNumber, amount and pledgeDate are required." }, { message: "Amount and date are required." });
                  }

                  let validatedPhoneNumber;
                  try {
                    validatedPhoneNumber = validatePhoneNumber(phoneNumber, "GH");
                  } catch (e) {
                    return res.status(400).json({ message: e?.message || "Invalid phone number" });
                  }
        
                  const pledges = await Pledge.create({
                    church: req.activeChurch._id,
                    name,
                    phoneNumber: validatedPhoneNumber,
                    serviceType,
                    amount,
                    pledgeDate,
                    deadline,
                    note,
                    status: "Not Started",
                    churchProject: churchProject || undefined,
                    event: event || undefined,
                    createdBy: req.user._id
                    });

      
        
                  return res.status(200).json({ message: "Pledge created successfully", pledges });
    } catch (error) {
        return res.status(400).json({message: "Pledge could not be created", error: error.message})
    }
}



const getAllPledge = async (req, res) => {
    
    try {
          const { page = 1, limit = 10, search = "", serviceType, status, dateFrom, dateTo, recordedBy, churchProject, event } = req.query;
                
                    const pageNum = Math.max(1, parseInt(page, 10) || 1);
                    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
                    const skip = (pageNum - 1) * limitNum;
                
                    // MAIN QUERY
                    const query = {};
                
                    query.church = req.activeChurch._id;
                
                    // Filter by serviceType
                    if (serviceType) {
                      query.serviceType = serviceType;
                    }

                    // Filter by status (case-insensitive exact match — stored values are title case)
                    if (status) {
                      query.status = { $regex: `^${escapeRegex(String(status).trim())}$`, $options: "i" };
                    }

                    // Filter by linked fundraiser
                    if (churchProject) {
                      query.churchProject = churchProject;
                    }

                    // Filter by linked program
                    if (event) {
                      query.event = event;
                    }

                    // search by name, phone, or recordedBy
                    if (search) {
                        const trimmedSearch = String(search || "").trim();
                        const escaped = escapeRegex(trimmedSearch);

                        // Phone numbers are stored normalized (e.g. +233…) — expand the
                        // query so local (0…) and international (233…) formats both match.
                        const phonePatterns = new Set([escaped]);
                        const phoneDigits = trimmedSearch.replace(/\D/g, "");
                        if (phoneDigits.startsWith("233") && phoneDigits.length > 3) {
                          phonePatterns.add(escapeRegex(phoneDigits.slice(3)));
                        }
                        if (phoneDigits.startsWith("0") && phoneDigits.length > 1) {
                          phonePatterns.add(escapeRegex(phoneDigits.slice(1)));
                          phonePatterns.add(escapeRegex(`233${phoneDigits.slice(1)}`));
                        }

                        const User = (await import("../../../models/userModel.js")).default;
                        const matchingUsers = await User.find({
                            fullName: { $regex: escaped, $options: "i" }
                        }).select("_id");
                        const recordedByIds = matchingUsers.map(u => u._id);
                        query.$or = [
                            { name: { $regex: escaped, $options: "i" } },
                            ...[...phonePatterns].map((p) => ({ phoneNumber: { $regex: p, $options: "i" } })),
                            ...(recordedByIds.length ? [{ createdBy: { $in: recordedByIds } }] : [])
                        ];
                    }

                    // Filter by recordedBy (via createdBy user fullName)
                    if (recordedBy) {
                        const User = (await import("../../../models/userModel.js")).default;
                        const matchingUsers = await User.find({
                            fullName: { $regex: recordedBy, $options: "i" }
                        }).select("_id");
                        const recordedByUserIds = matchingUsers.map(u => u._id);
                        query.createdBy = { $in: recordedByUserIds.length ? recordedByUserIds : [null] };
                    }
                
                 // Filter by date range
                if (dateFrom || dateTo) {
                  query.pledgeDate = {};
                
                  // Filter from a starting date
                  if (dateFrom) {
                    const startDate = new Date(dateFrom);
                    startDate.setHours(0, 0, 0, 0); // Start of the day
                    query.pledgeDate.$gte = startDate;
                  }
                
                  // Filter up to an ending date
                  if (dateTo) {
                    const endDate = new Date(dateTo);
                    endDate.setHours(23, 59, 59, 999); // End of the day
                    query.pledgeDate.$lte = endDate;
                  }
                }
                
                    // FETCH ATTENDANCES
                    const pledges = await Pledge.find(query)
                    .select("name phoneNumber serviceType amount pledgeDate deadline status createdBy churchProject event referenceId createdAt")
                    .populate("createdBy", "fullName")
                    .populate("churchProject", "name")
                    .populate("event", "title date")
                      .sort({ createdAt: -1 })
                      .skip(skip)
                      .limit(limitNum)
                      .lean();
                
                    // COUNT TOTAL ATTENDANCES
                    const totalPledges = await Pledge.countDocuments(query);
                
                     // Compute totalPaid, remainingBalance and derived status for each pledge
    const pledgesWithBalance = await Promise.all(
      pledges.map(async (pledge) => {
        const payments = await PledgePayment.find({ pledge: pledge._id }).lean();
        const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
        const remainingBalance = pledge.amount - totalPaid;
        const status = derivePledgeStatus(totalPaid, pledge.amount, pledge.deadline);
        // Keep stored status in sync for filtering (auto-derived, not user-set)
        if (pledge.status !== status) {
          await Pledge.updateOne({ _id: pledge._id }, { status });
        }
        return {
          ...pledge,
          status,
          totalPaid,
          remainingBalance
        };
      })
    );
                     // PAGINATION DETAILS
                    const totalPages = Math.ceil(totalPledges / limitNum);
                    const pagination = {
                      totalResult: totalPledges,
                      totalPages,
                      currentPage: pageNum,
                      hasPrev: pageNum > 1,
                      hasNext: pageNum < totalPages,
                      prevPage: pageNum > 1 ? pageNum - 1 : null,
                      nextPage: pageNum < totalPages ? pageNum + 1 : null,
                    };
                
                    // IF NO RESULTS
                    if (!pledges || pledges.length === 0) {
                      return res.status(200).json({
                        message: "No Pledges record found.",
                        pagination: {
                          totalResult: 0,
                          totalPages: 0,
                          currentPage: pageNum,
                          hasPrev: false,
                          hasNext: false,
                          prevPage: null,
                          nextPage: null,
                        },
                        count: 0,
                        pledges: [],
                      });
                    }
                
                   
                    // SUCCESS RESPONSE
                    return res.status(200).json({
                      message: "Pledges fetched successfully",
                      pagination,
                      count: pledges.length,
                      pledges: pledgesWithBalance
                    })
    } catch (error) {
        return res.status(400).json({message: "Pledges could not be fetched", error: error.message})
    }
}

const getSinglePledge = async (req, res) => {
    
    try {
        const {id} = req.params;
        const query = { _id: id, church: req.activeChurch._id }

        const pledges = await Pledge.findOne(query).populate("churchProject", "name").populate("event", "title date")

        if(!pledges) {
            return res.status(404).json({message: "Pledge not found"})
        }

         // DAYS UNTIL DEADLINE (deadline is optional)
    let daysUntilDeadline = null;

    if (pledges.deadline) {
      const today = new Date();
      const deadline = new Date(pledges.deadline);

      // Remove time part to avoid off-by-one errors
      today.setHours(0, 0, 0, 0);
      deadline.setHours(0, 0, 0, 0);

      const diffTime = deadline - today;
      daysUntilDeadline = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // To prevent negative values
      if (daysUntilDeadline < 0) daysUntilDeadline = 0;
    }

    // Derived status + totals (auto-computed from payments)
    const paymentTotals = await PledgePayment.aggregate([
      { $match: { pledge: pledges._id } },
      { $group: { _id: null, totalPaid: { $sum: "$amount" } } }
    ]);
    const totalPaid = Number(paymentTotals?.[0]?.totalPaid || 0);
    const derivedStatus = derivePledgeStatus(totalPaid, pledges.amount, pledges.deadline);
    if (pledges.status !== derivedStatus) {
      pledges.status = derivedStatus;
      await pledges.save();
    }


        return res.status(200).json({
          message: "Pledge found successfully",
          pledges,
          daysUntilDeadline,
          totalPaid,
          remainingBalance: Number(pledges.amount || 0) - totalPaid,
          status: derivedStatus

        })
    } catch (error) {
        return res.status(400).json({message: "Pledge could not be found", error: error.message})
    }
}


const updatePledge = async (req, res) => {
    
    try {
         const {id} = req.params;
                        const query = { _id: id, church: req.activeChurch._id }

                        // Status is auto-derived from payments — never user-set
                        delete req.body.status;

                        if (req.body?.phoneNumber !== undefined) {
                          const rawPhone = String(req.body.phoneNumber || "").trim();
                          if (rawPhone) {
                            try {
                              req.body.phoneNumber = validatePhoneNumber(rawPhone, "GH");
                            } catch (e) {
                              return res.status(400).json({ message: e?.message || "Invalid phone number" });
                            }
                          } else {
                            req.body.phoneNumber = "";
                          }
                        }
                
                        const pledges = await Pledge.findOneAndUpdate(query, req.body, {
                            new: true,
                            runValidators: true
                        })
                
                        if(!pledges) {
                            return res.status(404).json({message: "Pledges not found"})
                        }

                        // Recompute auto status (amount may have changed)
                        const paymentTotals = await PledgePayment.aggregate([
                          { $match: { pledge: pledges._id } },
                          { $group: { _id: null, totalPaid: { $sum: "$amount" } } }
                        ]);
                        const totalPaid = Number(paymentTotals?.[0]?.totalPaid || 0);
                        const derivedStatus = derivePledgeStatus(totalPaid, pledges.amount, pledges.deadline);
                        if (pledges.status !== derivedStatus) {
                          pledges.status = derivedStatus;
                          await pledges.save();
                        }

                        return res.status(200).json({message: "Pledges updated successfully", pledges, totalPaid, status: derivedStatus})
    } catch (error) {
        return res.status(400).json({message: "Pledges could not be updated", error: error.message})
    }
}


const deletePledge = async (req, res) => {
    
    try {
        const {id} = req.params;
                        const query = { _id: id, church: req.activeChurch._id }
                        
                        const pledges = await Pledge.findOneAndDelete(query)
                
                        if(!pledges) {
                            return res.status(404).json({message: "Pledges not found"})
                        }
                
                        return res.status(200).json({message: "Pledges deleted successfully", pledges})
    } catch (error) {
        return res.status(400).json({message: "Pledges could not be deleted", error: error.message})
    }
}
const getPledgesKPI = async (req, res) => {
  try {
    const query = { church: req.activeChurch._id };

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const pctChange = (current, previous) => {
      const c = Number(current || 0);
      const p = Number(previous || 0);
      if (!p) return c ? 100 : 0;
      return ((c - p) / p) * 100;
    };

    const [
      totalPledges,
      totalPledgesPrev,
      [pledgedAgg],
      [pledgedPrevAgg],
      [paidAgg],
      [paidPrevAgg]
    ] = await Promise.all([
      Pledge.countDocuments(query),
      Pledge.countDocuments({ ...query, createdAt: { $lt: startOfMonth } }),
      Pledge.aggregate([
        { $match: query },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]),
      Pledge.aggregate([
        { $match: { ...query, createdAt: { $lt: startOfMonth } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]),
      PledgePayment.aggregate([
        { $match: query },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]),
      PledgePayment.aggregate([
        { $match: { ...query, paymentDate: { $lt: startOfMonth } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ])
    ]);

    const totalPledged = Number(pledgedAgg?.total || 0);
    const totalPledgedPrev = Number(pledgedPrevAgg?.total || 0);
    const totalPaid = Number(paidAgg?.total || 0);
    const totalPaidPrev = Number(paidPrevAgg?.total || 0);
    const outstanding = Math.max(0, totalPledged - totalPaid);
    const outstandingPrev = Math.max(0, totalPledgedPrev - totalPaidPrev);

    const change = {
      total: pctChange(totalPledges, totalPledgesPrev),
      pledged: pctChange(totalPledged, totalPledgedPrev),
      paid: pctChange(totalPaid, totalPaidPrev),
      outstanding: pctChange(outstanding, outstandingPrev)
    };

    const diff = {
      total: totalPledges - totalPledgesPrev
    };

    return res.status(200).json({
      message: "Pledges KPI fetched successfully",
      kpi: { change, diff }
    });
  } catch (error) {
    return res.status(400).json({
      message: "Could not fetch Pledges KPI",
      error: error.message
    });
  }
};

export {createPledge, getAllPledge, getSinglePledge, updatePledge, deletePledge, getPledgesKPI}
