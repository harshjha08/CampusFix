import express from 'express';
const app = express();
const port = 3000;
app.use(express.json());
// sending data
app.post('/complaints', (req, res) => {
    const complaintData = req.body;
    if(!complaintData.title || !complaintData.description || !complaintData.location){
        res.status(400).send("Bad Request");
    }
    res.status(201).send(complaintData);
})
app.put('/complaints/:id', (req,res) => {
    const complaintId = req.params.id;
    const UpdatedData = req.body;
    res.send({
        id: complaintId,
        updatedComplaint: UpdatedData
    });
});
app.patch('/complaints/:id', (req,res) => {
    const complaintId = req.params.id;
    const updatedData = req.body.location;
    res.send({
        id: complaintId,
        location : updatedData
    });
});
app.delete('/complaints/:id', (req,res) => {
    const complaintId = req.params.id;
    res.send("Complaint Id " + complaintId + "Deleted Successfully");
});
// reading data 
app.get('/complaints/:id', (req, res) => {
    res.send(req.params.id);
});
app.get('/complaints', (req, res) => {
    const status = req.query.status;
    res.send(status);
});
app.get('/', (req, res) => {
    res.send("Welcome to the CampusFix");
});
app.get('/about', (req, res) => {
    res.send("CampusFix is a campus issue management platform");
});
//running server
app.listen(port, () =>{
    console.log("CampusFix Server is running on port " + port);
});
